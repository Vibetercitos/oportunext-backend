import type { HttpMailClient } from '../../../shared/infrastructure/http-mail.js';
import { NotificationMailPort } from '../application/ports/notification-mail.port.js';
import { renderStatusEmail } from './status-email.js';

/**
 * Status change emails through an HTTP email API (Brevo or Resend). One email
 * per transition is guaranteed by the delivery claim in
 * ProcessStatusNotification; the message id is not sent, because Brevo
 * rejects it as a header value (400 out_of_range).
 */
export class HttpNotificationMail extends NotificationMailPort {
  constructor(private readonly client: HttpMailClient) {
    super();
  }

  async sendStatusChanged(to: string, status: string, _messageId: string): Promise<void> {
    await this.client.send({ to, ...renderStatusEmail(status) });
  }
}
