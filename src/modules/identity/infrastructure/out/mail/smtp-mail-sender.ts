import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import type { Env } from '../../../../../shared/config/env.js';
import { MailSenderPort } from '../../../application/ports/mail-sender.port.js';
import { type AccountLinkPath, buildAccountLink } from './account-links.js';

interface AccountEmail {
  path: AccountLinkPath;
  subject: string;
  intro: string;
  validity: string;
}

const SET_PASSWORD: AccountEmail = {
  path: 'set-password',
  subject: 'Define tu contraseña de OportuNext',
  intro:
    'Tu organización fue registrada en OportuNext. Para entrar como gestor, define tu contraseña en este enlace:',
  validity: 'El enlace vence en 72 horas y solo se puede usar una vez.',
};

const PASSWORD_RESET: AccountEmail = {
  path: 'reset-password',
  subject: 'Recupera tu contraseña de OportuNext',
  intro:
    'Recibimos un pedido para cambiar tu contraseña. Define una nueva en este enlace:',
  validity:
    'El enlace vence en 30 minutos y solo se puede usar una vez. Si no lo pediste, ignora este correo.',
};

/**
 * SMTP adapter: switching providers is only configuration. In development
 * Mailpit receives every email. Failures are logged without the token or the
 * recipient, and rethrown for the use case to decide.
 */
@Injectable()
export class SmtpMailSender extends MailSenderPort {
  private readonly logger = new Logger(SmtpMailSender.name);
  private readonly transporter: Transporter;
  private readonly from: string;
  private readonly frontendUrl: string;

  constructor(config: ConfigService<Env, true>) {
    super();
    const user = config.get('SMTP_USER', { infer: true });
    this.transporter = createTransport({
      host: config.get('SMTP_HOST', { infer: true }),
      port: config.get('SMTP_PORT', { infer: true }),
      secure: config.get('SMTP_SECURE', { infer: true }),
      auth: user
        ? { user, pass: config.get('SMTP_PASSWORD', { infer: true }) }
        : undefined,
    });
    this.from = config.get('MAIL_FROM', { infer: true });
    this.frontendUrl = config.get('FRONTEND_URL', { infer: true });
  }

  sendSetPasswordLink(to: string, token: string): Promise<void> {
    return this.send(to, token, SET_PASSWORD);
  }

  sendPasswordResetLink(to: string, token: string): Promise<void> {
    return this.send(to, token, PASSWORD_RESET);
  }

  async sendNotificationEmail(
    to: string,
    subject: string,
    text: string,
  ): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: this.from,
        to,
        subject,
        text,
        html: `<p>${text}</p>`,
      });
    } catch (error) {
      this.logger.error(
        'Could not send the notification email',
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }

  private async send(
    to: string,
    token: string,
    email: AccountEmail,
  ): Promise<void> {
    const link = buildAccountLink(this.frontendUrl, email.path, token);
    try {
      await this.transporter.sendMail({
        from: this.from,
        to,
        subject: email.subject,
        text: `${email.intro}\n\n${link}\n\n${email.validity}`,
        html: `<p>${email.intro}</p><p><a href="${link}">${link}</a></p><p>${email.validity}</p>`,
      });
    } catch (error) {
      this.logger.error(
        `Could not send the ${email.path} email`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }
}
