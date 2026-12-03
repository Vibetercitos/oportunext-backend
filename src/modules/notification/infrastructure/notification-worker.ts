import { Queue, Worker, type ConnectionOptions } from 'bullmq';
import type { DataSource } from 'typeorm';
import dataSource from '../../../database/data-source.js';
import { validateEnv } from '../../../shared/config/env.js';
import { createHttpMailClient } from '../../../shared/infrastructure/http-mail-client.factory.js';
import { ProcessStatusNotification } from '../application/process-status-notification.js';
import { HttpNotificationMail } from './http-notification-mail.js';
import { SmtpNotificationMail } from './smtp-notification-mail.js';
import { TypeOrmNotificationRepository } from './typeorm-notification.repository.js';

export const NOTIFICATION_QUEUE = 'application-status-notifications';

export function redisConnection(redisUrl: string): ConnectionOptions {
  const url = new URL(redisUrl);
  if (!['redis:', 'rediss:'].includes(url.protocol)) throw new Error('REDIS_URL must use redis: or rediss:');
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: url.pathname && url.pathname !== '/' ? Number(url.pathname.slice(1)) : 0,
    ...(url.protocol === 'rediss:' ? { tls: {} } : {}),
  };
}

/** Reconcile the outbox with Redis; a lost queue is repopulated after one minute. */
export async function dispatchPending(queue: Queue, source: DataSource = dataSource): Promise<number> {
  let count = 0;
  await source.transaction(async (manager) => {
    const rows = await manager.query(
      `SELECT outbox.id FROM notification_outbox AS outbox
       WHERE (outbox.enqueued_at IS NULL OR outbox.enqueued_at < NOW() - INTERVAL '1 minute')
         AND NOT EXISTS (SELECT 1 FROM notification_deliveries AS delivery WHERE delivery.outbox_id = outbox.id)
       ORDER BY changed_at ASC LIMIT 25 FOR UPDATE SKIP LOCKED`,
    ) as Array<{ id: string }>;
    for (const row of rows) {
      await queue.add('status-changed', { outboxId: row.id }, {
        jobId: row.id,
        attempts: 5,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: { age: 7 * 24 * 60 * 60, count: 10000 },
      });
      await manager.query('UPDATE notification_outbox SET enqueued_at = NOW() WHERE id = $1', [row.id]);
      count += 1;
    }
  });
  return count;
}

async function main(): Promise<void> {
  const env = validateEnv(process.env);
  if (!env.REDIS_URL) throw new Error('REDIS_URL is required by the notification worker');
  await dataSource.initialize();
  const connection = redisConnection(env.REDIS_URL);
  const queue = new Queue(NOTIFICATION_QUEUE, { connection });
  const repository = new TypeOrmNotificationRepository(dataSource);
  // smtp (Mailpit in development), or brevo/resend (HTTP API; Railway blocks SMTP).
  const client = createHttpMailClient(env);
  const mail = client
    ? new HttpNotificationMail(client)
    : new SmtpNotificationMail({
      host: env.SMTP_HOST!, port: env.SMTP_PORT, secure: env.SMTP_SECURE,
      user: env.SMTP_USER, password: env.SMTP_PASSWORD, from: env.MAIL_FROM,
    });
  const processor = new ProcessStatusNotification(repository, mail);
  const worker = new Worker(NOTIFICATION_QUEUE, async (job) => {
    await processor.execute(String(job.data.outboxId));
  }, { connection, concurrency: 2 });
  worker.on('failed', (job, error) => {
    // Do not log the recipient or message content.
    console.error(`Notification job ${job?.id ?? 'unknown'} failed: ${error.message}`);
  });
  const poll = async () => {
    try { await dispatchPending(queue); }
    catch (error) { console.error('Notification outbox dispatch failed', error); }
  };
  await poll();
  const timer = setInterval(() => { void poll(); }, 5000);
  const stop = async () => {
    clearInterval(timer);
    await worker.close();
    await queue.close();
    await dataSource.destroy();
  };
  process.once('SIGINT', () => { void stop().then(() => process.exit(0)); });
  process.once('SIGTERM', () => { void stop().then(() => process.exit(0)); });
}

if (process.argv[1]?.endsWith('notification-worker.js')) {
  main().catch((error) => { console.error('Notification worker failed to start', error); process.exitCode = 1; });
}
