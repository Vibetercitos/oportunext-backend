import { NotFoundError } from '../../../../shared/domain/application-error.js';
import { AuditLogPort } from '../../../audit/application/ports/audit-log.port.js';
import { ApplicationNotFoundError, UnauthorizedManagerError } from '../../domain/errors.js';
import type { ApplicationRepositoryPort } from '../ports/application.repository.port.js';
import type { OpportunityPort } from '../ports/opportunity.port.js';
import type { ProfileLookupPort } from '../ports/profile-lookup.port.js';

export class GetApplicationCvUrlUseCase {
  constructor(
    private readonly applications: ApplicationRepositoryPort,
    private readonly opportunities: OpportunityPort,
    private readonly profiles: ProfileLookupPort,
    private readonly audit: AuditLogPort,
  ) {}

  async execute(input: { applicationId: string; managerUserId: string; managerOrgId: string }): Promise<{ url: string; expiresAt: Date }> {
    const application = await this.applications.findById(input.applicationId);
    if (!application) {
      await this.audit.record({ actorId: input.managerUserId, actorRole: 'manager', action: 'cv.access_denied', resourceType: 'application', resourceId: input.applicationId, outcome: 'denied' });
      throw new ApplicationNotFoundError(input.applicationId);
    }
    const opportunity = await this.opportunities.findById(application.opportunityId);
    if (!opportunity || opportunity.organizationId !== input.managerOrgId) {
      await this.audit.record({ actorId: input.managerUserId, actorRole: 'manager', action: 'cv.access_denied', resourceType: 'cv', resourceId: application.volunteerId, outcome: 'denied', metadata: { applicationId: application.id, opportunityId: application.opportunityId } });
      throw new UnauthorizedManagerError();
    }
    const url = await this.profiles.getCvDownloadUrl(application.volunteerId);
    if (!url) throw new NotFoundError('CV');
    await this.audit.record({ actorId: input.managerUserId, actorRole: 'manager', action: 'cv.access_granted', resourceType: 'cv', resourceId: application.volunteerId, outcome: 'allowed', metadata: { applicationId: application.id, opportunityId: application.opportunityId } });
    return { url, expiresAt: new Date(Date.now() + 300_000) };
  }
}
