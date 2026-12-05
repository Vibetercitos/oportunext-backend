import { AuditLogPort } from '../../../audit/application/ports/audit-log.port.js';
import type { ManagerProfileSummary } from '../../../profile/application/ports/profile-access.port.js';
import { ApplicationNotFoundError, UnauthorizedManagerError } from '../../domain/errors.js';
import type { Application } from '../../domain/application.js';
import type { ApplicationRepositoryPort } from '../ports/application.repository.port.js';
import type { OpportunityPort } from '../ports/opportunity.port.js';
import type { ProfileLookupPort } from '../ports/profile-lookup.port.js';

/** One applicant profile, including authorization for direct URL loads. */
export class GetApplicantUseCase {
  constructor(
    private readonly applications: ApplicationRepositoryPort,
    private readonly profiles: ProfileLookupPort,
    private readonly opportunities: OpportunityPort,
    private readonly audit: AuditLogPort,
  ) {}

  async execute(input: { applicationId: string; managerUserId: string; managerOrgId: string }): Promise<{ application: Application; profile: ManagerProfileSummary }> {
    const application = await this.applications.findById(input.applicationId);
    if (!application) throw new ApplicationNotFoundError(input.applicationId);
    const opportunity = await this.opportunities.findById(application.opportunityId);
    if (!opportunity || opportunity.organizationId !== input.managerOrgId) {
      await this.audit.record({ actorId: input.managerUserId, actorRole: 'manager', action: 'profile.access_denied', resourceType: 'profile', resourceId: application.volunteerId, outcome: 'denied', metadata: { applicationId: application.id, opportunityId: application.opportunityId } });
      throw new UnauthorizedManagerError();
    }
    const profile = await this.profiles.getApplicantProfile(application.volunteerId);
    await this.audit.record({ actorId: input.managerUserId, actorRole: 'manager', action: 'profile.access_granted', resourceType: 'profile', resourceId: application.volunteerId, outcome: 'allowed', metadata: { applicationId: application.id, opportunityId: application.opportunityId } });
    return { application, profile };
  }
}
