import { Logger } from '@nestjs/common';
import type { HttpMailClient } from '../../../../../shared/infrastructure/http-mail.js';
import { MailSenderPort } from '../../../application/ports/mail-sender.port.js';
import {
  type AccountEmail,
  PASSWORD_RESET,
  renderAccountEmail,
  SET_PASSWORD,
} from './account-emails.js';

/**
 * Account emails through an HTTP email API (Brevo or Resend), with the same
 * content as the SMTP adapter. Failures are logged without the token or the recipient, and
 * rethrown for the use case to decide.
 */
export class HttpMailSender extends MailSenderPort {
  private readonly logger = new Logger(HttpMailSender.name);

  constructor(
    private readonly client: HttpMailClient,
    private readonly frontendUrl: string,
  ) {
    super();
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
      await this.client.send({
        to,
        ...renderAccountEmail(email, this.frontendUrl, token),
      });
    } catch (error) {
      this.logger.error(
        `Could not send the ${email.path} email`,
        error instanceof Error ? error.message : String(error),
      );
      throw error;
    }
  }
}
