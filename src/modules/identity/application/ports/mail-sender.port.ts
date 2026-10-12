export abstract class MailSenderPort {
  abstract sendSetPasswordLink(to: string, token: string): Promise<void>;
  abstract sendPasswordResetLink(to: string, token: string): Promise<void>;
}
