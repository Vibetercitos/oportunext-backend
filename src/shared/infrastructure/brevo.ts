export const BREVO_SEND_URL = 'https://api.brevo.com/v3/smtp/email';

export interface BrevoMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  headers?: Record<string, string>;
}

export interface Mailbox {
  name?: string;
  email: string;
}

/**
 * Brevo refused the email. Carries only the HTTP status and Brevo's error
 * code: never the recipient or the content, so it is safe to log.
 */
export class BrevoSendError extends Error {
  constructor(
    readonly status: number,
    readonly code?: string,
  ) {
    super(`Brevo rejected the email: HTTP ${status}${code ? ` ${code}` : ''}`);
    this.name = 'BrevoSendError';
  }
}

/** `Name <email>` or a bare `email`, as in MAIL_FROM. */
export function parseMailbox(value: string): Mailbox {
  const match = /^\s*(.*?)\s*<\s*([^<>\s]+)\s*>\s*$/.exec(value);
  if (!match) return { email: value.trim() };
  const name = match[1].replace(/^"(.*)"$/, '$1').trim();
  return name ? { name, email: match[2] } : { email: match[2] };
}

/**
 * Brevo's transactional email API over HTTPS (Railway blocks outbound SMTP
 * below the Pro plan). The sender must be verified in the Brevo account.
 */
export class BrevoClient {
  private readonly sender: Mailbox;

  constructor(
    private readonly apiKey: string,
    from: string,
    private readonly fetchImpl: typeof fetch = fetch,
    private readonly timeoutMs = 10_000,
  ) {
    this.sender = parseMailbox(from);
  }

  async send(message: BrevoMessage): Promise<void> {
    const response = await this.fetchImpl(BREVO_SEND_URL, {
      method: 'POST',
      headers: {
        'api-key': this.apiKey,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: this.sender,
        to: [{ email: message.to }],
        subject: message.subject,
        textContent: message.text,
        ...(message.html ? { htmlContent: message.html } : {}),
        ...(message.headers ? { headers: message.headers } : {}),
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) {
      throw new BrevoSendError(response.status, await errorCodeOf(response));
    }
  }
}

async function errorCodeOf(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.json()) as { code?: unknown };
    return typeof body.code === 'string' ? body.code : undefined;
  } catch {
    return undefined;
  }
}
