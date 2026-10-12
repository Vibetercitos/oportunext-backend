import { createHash } from 'node:crypto';

export function createNotificationIdempotencyKey(
  applicationId: string,
  statusNotified: string,
): string {
  return createHash('sha256')
    .update(`${applicationId}:${statusNotified}`)
    .digest('hex');
}

export interface NotificacionEnviadaProps {
  id: string;
  idempotencyKey: string;
  applicationId: string;
  statusNotified: string;
  sentAt: Date;
}

export class NotificacionEnviada {
  private constructor(private readonly props: NotificacionEnviadaProps) {}

  static create(params: {
    id?: string;
    applicationId: string;
    statusNotified: string;
    sentAt?: Date;
  }): NotificacionEnviada {
    const sentAt = params.sentAt ?? new Date();
    const idempotencyKey = createNotificationIdempotencyKey(
      params.applicationId,
      params.statusNotified,
    );

    return new NotificacionEnviada({
      id: params.id ?? crypto.randomUUID(),
      idempotencyKey,
      applicationId: params.applicationId,
      statusNotified: params.statusNotified,
      sentAt,
    });
  }

  get id(): string {
    return this.props.id;
  }

  get idempotencyKey(): string {
    return this.props.idempotencyKey;
  }

  get applicationId(): string {
    return this.props.applicationId;
  }

  get statusNotified(): string {
    return this.props.statusNotified;
  }

  get sentAt(): Date {
    return this.props.sentAt;
  }
}
