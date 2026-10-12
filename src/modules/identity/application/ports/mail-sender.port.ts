export abstract class MailSenderPort {
  abstract sendSetPasswordLink(to: string, token: string): Promise<void>;
  abstract sendPasswordResetLink(to: string, token: string): Promise<void>;
  abstract sendNotificationEmail(
    to: string,
    subject: string,
    text: string,
  ): Promise<void>;
}
