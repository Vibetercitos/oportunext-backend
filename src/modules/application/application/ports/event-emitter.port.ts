import type { ApplicationStatus } from '../../domain/application.js';

export interface ApplicationStatusChangedEvent {
  applicationId: string;
  opportunityId: string;
  volunteerId: string;
  previousStatus: ApplicationStatus;
  newStatus: ApplicationStatus;
  changedAt: Date;
}

export abstract class EventEmitterPort {
  abstract emitApplicationStatusChanged(
    event: ApplicationStatusChangedEvent,
  ): Promise<void>;
}
