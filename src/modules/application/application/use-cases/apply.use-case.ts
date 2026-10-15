import { Application } from '../../domain/application.js';
import {
  ApplicationDuplicateError,
  ProfileIncompleteError,
} from '../../domain/errors.js';
import type { ApplicationRepositoryPort } from '../ports/application.repository.port.js';
import type { ProfileLookupPort } from '../ports/profile-lookup.port.js';
import type { OpportunityPort } from '../ports/opportunity.port.js';
import { OpportunityNotFoundError } from '../../domain/errors.js';

export interface ApplyInput {
  opportunityId: string;
  volunteerUserId: string;
}

export class ApplyUseCase {
  constructor(
    private readonly applicationRepo: ApplicationRepositoryPort,
    private readonly perfilLookup: ProfileLookupPort,
    private readonly opportunities: OpportunityPort,
  ) {}

  async execute(input: ApplyInput): Promise<Application> {
    const opportunity = await this.opportunities.findById(input.opportunityId);
    if (
      !opportunity ||
      opportunity.status !== 'published' ||
      !opportunity.acceptsApplications ||
      !opportunity.organizationIsActive
    ) {
      throw new OpportunityNotFoundError();
    }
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
