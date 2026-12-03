import { type HttpMailClient, type MailMessage, parseMailbox } from './http-mail.js';

export const RESEND_SEND_URL = 'https://api.resend.com/emails';

/**
 * Resend refused the email. Carries only the HTTP status and Resend's error
 * name: never the recipient or the content, so it is safe to log.
 */
export class ResendSendError extends Error {
  constructor(
    readonly status: number,
    readonly code?: string,
  ) {
    super(`Resend rejected the email: HTTP ${status}${code ? ` ${code}` : ''}`);
    this.name = 'ResendSendError';
  }
}

/**
 * Resend's email API over HTTPS. MAIL_FROM must use a domain verified in the
 * Resend account (for example no-reply@oxtunity.com).
 */
export class ResendClient implements HttpMailClient {
  private readonly from: string;
  private readonly replyTo?: string;

  constructor(
    private readonly apiKey: string,
    from: string,
    replyTo?: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = 10_000,
  ) {
    const sender = parseMailbox(from);
    this.from = sender.name ? `${sender.name} <${sender.email}>` : sender.email;
    this.replyTo = replyTo?.trim() || undefined;
  }

  async send(message: MailMessage): Promise<void> {
    const response = await this.fetchImpl(RESEND_SEND_URL, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        ...(message.html ? { html: message.html } : {}),
        ...(this.replyTo ? { reply_to: this.replyTo } : {}),
        ...(message.headers ? { headers: message.headers } : {}),
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) {
      throw new ResendSendError(response.status, await errorNameOf(response));
    }
  }
}

async function errorNameOf(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as { name?: unknown };
    return typeof body.name === 'string' ? body.name : undefined;
  } catch {
    return undefined;
  }
}
