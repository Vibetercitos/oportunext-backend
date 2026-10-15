import { createHash } from 'node:crypto';
import type { NotificationMailPort } from './ports/notification-mail.port.js';
import type { NotificationRepositoryPort } from './ports/notification-repository.port.js';

/** One claim per application transition, even if the queue retries a job. */
export class ProcessStatusNotification {
  constructor(
    private readonly repository: NotificationRepositoryPort,
    private readonly mail: NotificationMailPort,
  ) {}

  async execute(outboxId: string): Promise<'sent' | 'duplicate' | 'missing'> {
    const event = await this.repository.findEvent(outboxId);
    if (!event) return 'missing';
    const to = await this.repository.findVolunteerEmail(event.volunteerId);
    if (!to) return 'missing';
    const key = createHash('sha256').update(`${event.applicationId}:${event.newStatus}`).digest('hex');
    if (!(await this.repository.claim(key, event.id))) return 'duplicate';
    try {
      await this.mail.sendStatusChanged(to, event.newStatus, `<${key}@oportunext.pe>`);
      await this.repository.markSent(key);
      return 'sent';
    } catch (error) {
      await this.repository.markFailed(key);
      throw error;
    }
  }
}
