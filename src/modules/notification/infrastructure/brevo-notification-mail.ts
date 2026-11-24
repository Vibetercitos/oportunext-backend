import type { BrevoClient } from '../../../shared/infrastructure/brevo.js';
import { NotificationMailPort } from '../application/ports/notification-mail.port.js';
import { renderStatusEmail } from './status-email.js';

/**
 * Status change emails through Brevo's HTTP API. One email per transition is
 * guaranteed by the delivery claim in ProcessStatusNotification; the message
 * id is not sent, because Brevo rejects it as a header value (400
 * out_of_range).
 */
export class BrevoNotificationMail extends NotificationMailPort {
  constructor(private readonly client: BrevoClient) {
    super();
  }

  async sendStatusChanged(to: string, status: string, _messageId: string): Promise<void> {
    await this.client.send({ to, ...renderStatusEmail(status) });
  }
}
