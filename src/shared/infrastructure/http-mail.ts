export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
  headers?: Record<string, string>;
}

/**
 * A transactional email API over HTTPS (Brevo or Resend). Railway blocks
 * outbound SMTP below the Pro plan, so deployments send through one of these.
 */
export interface HttpMailClient {
  send(message: MailMessage): Promise<void>;
}

export interface Mailbox {
  name?: string;
  email: string;
}

/** `Name <email>` or a bare `email`, as in MAIL_FROM. */
export function parseMailbox(value: string): Mailbox {
  const match = /^\s*(.*?)\s*<\s*([^<>\s]+)\s*>\s*$/.exec(value);
  if (!match) return { email: value.trim() };
  const name = match[1].replace(/^"(.*)"$/, '$1').trim();
  return name ? { name, email: match[2] } : { email: match[2] };
}
