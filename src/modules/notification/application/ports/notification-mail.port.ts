export abstract class NotificationMailPort {
  abstract sendStatusChanged(to: string, status: string, messageId: string): Promise<void>;
}
