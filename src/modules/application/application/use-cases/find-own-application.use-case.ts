import type { Application } from '../../domain/application.js';
import type { ApplicationRepositoryPort } from '../ports/application.repository.port.js';

export class FindOwnApplicationUseCase {
  constructor(private readonly applications: ApplicationRepositoryPort) {}
  execute(opportunityId: string, volunteerUserId: string): Promise<Application | null> {
    return this.applications.findByOpportunityAndVolunteer(opportunityId, volunteerUserId);
  }
}
