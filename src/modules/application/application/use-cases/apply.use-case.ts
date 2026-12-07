import { Application, type ApplicationSource } from '../../domain/application.js';
import { ValidationError } from '../../../../shared/domain/application-error.js';
import type { AttributableRecommendationPort } from '../../../recommendation/application/ports/attributable-recommendation.port.js';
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
  source?: ApplicationSource;
  recommendationId?: string;
}

export class ApplyUseCase {
  constructor(
    private readonly applicationRepo: ApplicationRepositoryPort,
    private readonly perfilLookup: ProfileLookupPort,
    private readonly opportunities: OpportunityPort,
    private readonly recommendations?: AttributableRecommendationPort,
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

    const source = input.source ?? 'direct';
    if (source === 'recommendation') {
      if (!input.recommendationId || !this.recommendations ||
        !(await this.recommendations.wasOpenedBy(input.recommendationId, input.volunteerUserId, input.opportunityId))) {
        throw new ValidationError([{ field: 'recommendationId', message: 'La recomendación no corresponde a esta postulación.' }]);
      }
    } else if (input.recommendationId) {
      throw new ValidationError([{ field: 'recommendationId', message: 'Solo se permite con origen recommendation.' }]);
    }

    const application = Application.create({
      opportunityId: input.opportunityId,
      volunteerId: input.volunteerUserId,
      source,
      recommendationId: input.recommendationId ?? null,
    });

    await this.applicationRepo.save(application);
    return application;
  }
}
