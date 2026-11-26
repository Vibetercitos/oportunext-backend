import { DataSource } from 'typeorm';
import { UserOrmEntity } from '../../identity/infrastructure/out/persistence/user.orm.entity.js';
import { NotificationRepositoryPort, type StatusNotification } from '../application/ports/notification-repository.port.js';
import { NotificationOutboxOrmEntity } from './notification-outbox.orm.entity.js';

export class TypeOrmNotificationRepository extends NotificationRepositoryPort {
  constructor(private readonly dataSource: DataSource) { super(); }

  async findEvent(id: string): Promise<StatusNotification | null> {
    const row = await this.dataSource.getRepository(NotificationOutboxOrmEntity).findOneBy({ id });
    return row && { id: row.id, applicationId: row.applicationId, volunteerId: row.volunteerId, newStatus: row.newStatus, changedAt: row.changedAt };
  }

  async findVolunteerEmail(userId: string): Promise<string | null> {
    const user = await this.dataSource.getRepository(UserOrmEntity).findOneBy({ id: userId });
    return user?.email ?? null;
  }

  /**
   * A delivery that failed and was never sent can be claimed again, so queue
   * retries actually resend it; one already sent, or in flight, cannot.
   */
  async claim(key: string, outboxId: string): Promise<boolean> {
    const rows = await this.dataSource.query(
      `INSERT INTO notification_deliveries (idempotency_key, outbox_id, claimed_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (idempotency_key) DO UPDATE SET claimed_at = NOW(), failed_at = NULL
         WHERE notification_deliveries.sent_at IS NULL AND notification_deliveries.failed_at IS NOT NULL
       RETURNING idempotency_key`,
      [key, outboxId],
    ) as Array<{ idempotency_key: string }>;
    return rows.length === 1;
  }

  async markSent(key: string): Promise<void> {
    await this.dataSource.query('UPDATE notification_deliveries SET sent_at = NOW() WHERE idempotency_key = $1', [key]);
  }

  async markFailed(key: string): Promise<void> {
    await this.dataSource.query('UPDATE notification_deliveries SET failed_at = NOW() WHERE idempotency_key = $1', [key]);
  }
}
