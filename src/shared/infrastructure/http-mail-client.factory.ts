import { BrevoClient } from './brevo.js';
import type { HttpMailClient } from './http-mail.js';
import { ResendClient } from './resend.js';

export interface HttpMailSettings {
  MAIL_TRANSPORT: 'smtp' | 'brevo' | 'resend';
  MAIL_FROM: string;
  MAIL_REPLY_TO?: string;
  BREVO_API_KEY?: string;
  RESEND_API_KEY?: string;
}

/**
 * The HTTP email client for MAIL_TRANSPORT, or undefined for smtp. The env
 * validation already guarantees the API key of the chosen provider.
 */
export function createHttpMailClient(settings: HttpMailSettings): HttpMailClient | undefined {
  switch (settings.MAIL_TRANSPORT) {
    case 'brevo':
      return new BrevoClient(settings.BREVO_API_KEY!, settings.MAIL_FROM);
    case 'resend':
      return new ResendClient(settings.RESEND_API_KEY!, settings.MAIL_FROM, settings.MAIL_REPLY_TO);
    default:
      return undefined;
  }
}
