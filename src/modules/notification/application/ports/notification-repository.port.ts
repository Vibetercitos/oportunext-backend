export interface StatusNotification {
  id: string;
  applicationId: string;
  volunteerId: string;
  newStatus: string;
  changedAt: Date;
}

export abstract class NotificationRepositoryPort {
  abstract findEvent(id: string): Promise<StatusNotification | null>;
  abstract findVolunteerEmail(userId: string): Promise<string | null>;
  /** Returns false when another attempt has already claimed this transition. */
  abstract claim(key: string, outboxId: string): Promise<boolean>;
  abstract markSent(key: string): Promise<void>;
  abstract markFailed(key: string): Promise<void>;
}
