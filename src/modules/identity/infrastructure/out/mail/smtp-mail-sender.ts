import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import type { Env } from '../../../../../shared/config/env.js';
import { MailSenderPort } from '../../../application/ports/mail-sender.port.js';
import {
  type AccountEmail,
  PASSWORD_RESET,
  renderAccountEmail,
  SET_PASSWORD,
} from './account-emails.js';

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

  private async send(
    to: string,
    token: string,
    email: AccountEmail,
  ): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: this.from,
        to,
        ...renderAccountEmail(email, this.frontendUrl, token),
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
