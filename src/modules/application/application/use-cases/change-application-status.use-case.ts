import type { Application, ApplicationStatus } from '../../domain/application.js';
import { ApplicationNotFoundError } from '../../domain/errors.js';
import type { ApplicationRepositoryPort } from '../ports/application.repository.port.js';
import type { EventEmitterPort } from '../ports/event-emitter.port.js';

export interface ChangeApplicationStatusInput {
  applicationId: string;
  managerUserId: string;
  managerOrgId: string;
  newStatus: ApplicationStatus;
}

export class ChangeApplicationStatusUseCase {
  constructor(
    private readonly applicationRepo: ApplicationRepositoryPort,
    private readonly eventEmitter: EventEmitterPort,
  ) {}

  async execute(input: ChangeApplicationStatusInput): Promise<Application> {
    const application = await this.applicationRepo.findById(input.applicationId);
    if (!application) {
      throw new ApplicationNotFoundError(input.applicationId);
    }

    const previousStatus = application.status;
    application.changeStatus(input.newStatus);

    await this.applicationRepo.save(application);

    await this.eventEmitter.emitApplicationStatusChanged({
      applicationId: application.id,
      opportunityId: application.opportunityId,
      volunteerId: application.volunteerId,
      previousStatus,
      newStatus: application.status,
      changedAt: application.updatedAt,
    });

    return application;
  }
}
