import { Application } from '../../domain/application.js';
import {
  ApplicationDuplicateError,
  ProfileIncompleteError,
} from '../../domain/errors.js';
import type { ApplicationRepositoryPort } from '../ports/application.repository.port.js';
import type { PerfilLookupPort } from '../ports/perfil-lookup.port.js';

export interface ApplyInput {
  opportunityId: string;
  volunteerUserId: string;
}

export class ApplyUseCase {
  constructor(
    private readonly applicationRepo: ApplicationRepositoryPort,
    private readonly perfilLookup: PerfilLookupPort,
  ) {}

  async execute(input: ApplyInput): Promise<Application> {
    const isComplete = await this.perfilLookup.isProfileComplete(input.volunteerUserId);
    if (!isComplete) {
      throw new ProfileIncompleteError();
    }

    const existing = await this.applicationRepo.findByOpportunityAndVolunteer(
      input.opportunityId,
      input.volunteerUserId,
    );

    if (existing) {
      throw new ApplicationDuplicateError();
    }

    const application = Application.create({
      opportunityId: input.opportunityId,
      volunteerId: input.volunteerUserId,
    });

    await this.applicationRepo.save(application);
    return application;
  }
}
