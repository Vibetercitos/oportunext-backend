import { createTransport, type Transporter } from 'nodemailer';
import { NotificationMailPort } from '../application/ports/notification-mail.port.js';

const LABELS: Record<string, string> = {
  in_review: 'en revisión',
  accepted: 'aceptada',
  rejected: 'rechazada',
};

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
    const label = LABELS[status] ?? status;
    await this.transport.sendMail({
      from: this.settings.from,
      to,
      messageId,
      subject: 'Tu postulación cambió de estado en OportuNext',
      text: `Tu postulación ahora está ${label}. Ingresa a OportuNext para ver los detalles.`,
    });
  }
}
