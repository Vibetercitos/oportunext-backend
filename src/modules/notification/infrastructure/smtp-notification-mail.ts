import { createTransport, type Transporter } from 'nodemailer';
import { NotificationMailPort } from '../application/ports/notification-mail.port.js';
import { renderStatusEmail } from './status-email.js';

export class SmtpNotificationMail extends NotificationMailPort {
  private readonly transport: Transporter;

  constructor(private readonly settings: { host: string; port: number; secure: boolean; user?: string; password?: string; from: string }) {
    super();
    this.transport = createTransport({
      host: settings.host, port: settings.port, secure: settings.secure,
      auth: settings.user ? { user: settings.user, pass: settings.password } : undefined,
    });
  }

  async sendStatusChanged(to: string, status: string, messageId: string): Promise<void> {
    await this.transport.sendMail({
      from: this.settings.from,
      to,
      messageId,
      ...renderStatusEmail(status),
    });
  }
}
