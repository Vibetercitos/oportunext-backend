import type { Application } from '../../domain/application.js';
import { UnauthorizedManagerError } from '../../domain/errors.js';
import type { ApplicationRepositoryPort, PaginatedResult } from '../ports/application.repository.port.js';
import type { OpportunityPort } from '../ports/opportunity.port.js';
import type { ProfileLookupPort } from '../ports/profile-lookup.port.js';
import type { ManagerProfileSummary } from '../../../profile/application/ports/profile-access.port.js';
import { AuditLogPort } from '../../../audit/application/ports/audit-log.port.js';

export interface ApplicantView {
  application: Application;
  profile: ManagerProfileSummary;
}

export class ListApplicantsUseCase {
  constructor(
    private readonly applications: ApplicationRepositoryPort,
    private readonly profiles: ProfileLookupPort,
    private readonly opportunities: OpportunityPort,
    private readonly audit: AuditLogPort,
  ) {}

  async execute(input: { opportunityId: string; managerUserId: string; managerOrgId: string; page?: number; pageSize?: number }): Promise<PaginatedResult<ApplicantView>> {
    const opportunity = await this.opportunities.findById(input.opportunityId);
    if (!opportunity || opportunity.organizationId !== input.managerOrgId) {
      await this.audit.record({ actorId: input.managerUserId, actorRole: 'manager', action: 'profile.access_denied', resourceType: 'opportunity', resourceId: input.opportunityId, outcome: 'denied' });
      throw new UnauthorizedManagerError();
    }
    const page = Math.max(1, input.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 20));
    const result = await this.applications.findByOpportunityId(input.opportunityId, page, pageSize);
    const items = await Promise.all(result.items.map(async (application) => {
      const profile = await this.profiles.getApplicantProfile(application.volunteerId);
      await this.audit.record({ actorId: input.managerUserId, actorRole: 'manager', action: 'profile.access_granted', resourceType: 'profile', resourceId: application.volunteerId, outcome: 'allowed', metadata: { applicationId: application.id, opportunityId: application.opportunityId } });
      return { application, profile };
    }));
    return { ...result, items };
  }
}
