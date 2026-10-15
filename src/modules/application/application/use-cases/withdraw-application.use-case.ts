import type { Application } from '../../domain/application.js';
import { ApplicationNotFoundError } from '../../domain/errors.js';
import type { ApplicationRepositoryPort } from '../ports/application.repository.port.js';

export interface WithdrawApplicationInput {
  applicationId: string;
  volunteerUserId: string;
}

export class WithdrawApplicationUseCase {
  constructor(private readonly applicationRepo: ApplicationRepositoryPort) {}

  async execute(input: WithdrawApplicationInput): Promise<Application> {
    const application = await this.applicationRepo.findById(input.applicationId);
    if (!application || application.volunteerId !== input.volunteerUserId) {
      throw new ApplicationNotFoundError(input.applicationId);
    }

    application.withdraw();
    await this.applicationRepo.save(application);

    return application;
  }
}
