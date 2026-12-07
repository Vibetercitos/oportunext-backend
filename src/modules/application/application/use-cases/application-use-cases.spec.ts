import { describe, expect, it } from 'vitest';
import { Application } from '../../domain/application.js';
import { ApplicationDuplicateError, OpportunityNotFoundError, ProfileIncompleteError, UnauthorizedManagerError } from '../../domain/errors.js';
import { ApplicationRepositoryPort, type ApplicationListFilter, type PaginatedResult } from '../ports/application.repository.port.js';
import { ProfileLookupPort } from '../ports/profile-lookup.port.js';
import { OpportunityPort, type OpportunitySnapshot } from '../ports/opportunity.port.js';
import { EventEmitterPort, type ApplicationStatusChangedEvent } from '../ports/event-emitter.port.js';
import { ApplyUseCase } from './apply.use-case.js';
import { ListOwnApplicationsUseCase } from './list-own-applications.use-case.js';
import { WithdrawApplicationUseCase } from './withdraw-application.use-case.js';
import { ChangeApplicationStatusUseCase } from './change-application-status.use-case.js';
import { ListApplicantsUseCase } from './list-applicants.use-case.js';
import { GetApplicationCvUrlUseCase } from './get-application-cv-url.use-case.js';
import { AuditLogPort, type AuditEventInput } from '../../../audit/application/ports/audit-log.port.js';
import { AttributableRecommendationPort } from '../../../recommendation/application/ports/attributable-recommendation.port.js';

const opportunity: OpportunitySnapshot = {
  id: 'opp1', organizationId: 'org1', status: 'published',
  acceptsApplications: true, organizationIsActive: true,
  title: 'Taller de lectura', organizationName: 'Casa Joven', category: 'education',
};

class MemoryApplications extends ApplicationRepositoryPort {
  items: Application[] = [];
  async save(application: Application) {
    if (this.items.some((item) => item.opportunityId === application.opportunityId && item.volunteerId === application.volunteerId && item.id !== application.id)) {
      throw new ApplicationDuplicateError();
    }
    this.items = [...this.items.filter((item) => item.id !== application.id), application];
  }
  async findById(id: string) { return this.items.find((item) => item.id === id) ?? null; }
  async findByOpportunityAndVolunteer(opportunityId: string, volunteerId: string) {
    return this.items.find((item) => item.opportunityId === opportunityId && item.volunteerId === volunteerId) ?? null;
  }
  async findByVolunteerId(volunteerId: string, page: number, pageSize: number, filter: ApplicationListFilter = 'all'): Promise<PaginatedResult<Application>> {
    const items = this.items.filter((item) => item.volunteerId === volunteerId && (filter === 'all' || (filter === 'active' ? ['submitted', 'in_review'].includes(item.status) : ['accepted', 'rejected', 'withdrawn'].includes(item.status))));
    return { items, total: items.length, page, pageSize };
  }
  async getStatusCountsByVolunteer(volunteerId: string) {
    const items = this.items.filter((item) => item.volunteerId === volunteerId);
    return {
      all: items.length,
      active: items.filter((item) => ['submitted', 'in_review'].includes(item.status)).length,
      resolved: items.filter((item) => ['accepted', 'rejected', 'withdrawn'].includes(item.status)).length,
      accepted: items.filter((item) => item.status === 'accepted').length,
    };
  }
  async findByOpportunityId(opportunityId: string, page: number, pageSize: number): Promise<PaginatedResult<Application>> {
    const items = this.items.filter((item) => item.opportunityId === opportunityId);
    return { items, total: items.length, page, pageSize };
  }
  async getCounts(opportunityIds: string[]) {
    return opportunityIds.map((opportunityId) => ({
      opportunityId,
      total: this.items.filter((item) => item.opportunityId === opportunityId && item.status !== 'withdrawn').length,
      pendingReview: this.items.filter((item) => item.opportunityId === opportunityId && item.status === 'submitted').length,
    }));
  }
}

class FakeOpportunities extends OpportunityPort {
  constructor(public item: OpportunitySnapshot | null = opportunity) { super(); }
  async findById(id: string) { return this.item?.id === id ? this.item : null; }
  async findByIds(ids: string[]) { return this.item && ids.includes(this.item.id) ? [this.item] : []; }
}

class FakeProfiles extends ProfileLookupPort {
  complete = true;
  async isProfileComplete() { return this.complete; }
  async getApplicantProfile(volunteerUserId: string) {
    return { userId: volunteerUserId, id: 'profile1', firstName: 'Ana', lastName: 'Torres', documentType: 'dni', birthDate: null, department: 'Lima', province: 'Lima', district: 'Lima', profilePhotoUrl: null, bannerPhotoUrl: null, galleryPhotoUrls: [], skills: [], interests: [], experience: null, bio: null, availability: null, hasCv: true, isComplete: true, missingFields: [] };
  }
  async getCvDownloadUrl() { return 'signed://cv'; }
}

class FakeEvents extends EventEmitterPort {
  events: ApplicationStatusChangedEvent[] = [];
  async emitApplicationStatusChanged(event: ApplicationStatusChangedEvent) { this.events.push(event); }
}

class FakeAudit extends AuditLogPort {
  inputs: AuditEventInput[] = [];
  async record(input: AuditEventInput) {
    this.inputs.push(input);
    return { ...input, id: crypto.randomUUID(), occurredAt: new Date(), metadata: input.metadata ?? {} };
  }
  async listForUser() { return { items: [], total: 0, page: 1, pageSize: 20 }; }
}

class FakeAttributableRecommendation extends AttributableRecommendationPort {
  async wasOpenedBy(id: string, volunteerId: string, opportunityId: string): Promise<boolean> {
    return id === 'rec1' && volunteerId === 'vol1' && opportunityId === 'opp1';
  }
}

describe('application use cases', () => {
  it('attributes only a clicked recommendation belonging to the applicant and opportunity', async () => {
    const repo = new MemoryApplications();
    const apply = new ApplyUseCase(repo, new FakeProfiles(), new FakeOpportunities(), new FakeAttributableRecommendation());
    await expect(apply.execute({ opportunityId: 'opp1', volunteerUserId: 'vol2', source: 'recommendation', recommendationId: 'rec1' })).rejects.toThrow();
    await expect(apply.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1', source: 'recommendation', recommendationId: 'rec2' })).rejects.toThrow();
    await expect(apply.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1', source: 'direct', recommendationId: 'rec1' })).rejects.toThrow();
    expect(repo.items).toHaveLength(0);
    const attributed = await apply.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1', source: 'recommendation', recommendationId: 'rec1' });
    expect(attributed.source).toBe('recommendation');
    expect(attributed.recommendationId).toBe('rec1');
    await expect(apply.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1', source: 'recommendation', recommendationId: 'rec1' })).rejects.toThrow(ApplicationDuplicateError);
  });
  it('rejects arbitrary or inactive opportunities and incomplete profiles', async () => {
    const repo = new MemoryApplications();
    const profiles = new FakeProfiles();
    const opportunities = new FakeOpportunities(null);
    const apply = new ApplyUseCase(repo, profiles, opportunities);
    await expect(apply.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' })).rejects.toThrow(OpportunityNotFoundError);
    opportunities.item = { ...opportunity, organizationIsActive: false };
    await expect(apply.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' })).rejects.toThrow(OpportunityNotFoundError);
    opportunities.item = { ...opportunity, acceptsApplications: false };
    await expect(apply.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' })).rejects.toThrow(OpportunityNotFoundError);
    opportunities.item = opportunity;
    profiles.complete = false;
    await expect(apply.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' })).rejects.toThrow(ProfileIncompleteError);
  });

  it('applies once, lists summary and withdraws', async () => {
    const repo = new MemoryApplications();
    const opportunities = new FakeOpportunities();
    const apply = new ApplyUseCase(repo, new FakeProfiles(), opportunities);
    const application = await apply.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' });
    expect(application.status).toBe('submitted');
    await expect(apply.execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' })).rejects.toThrow(ApplicationDuplicateError);
    const mine = await new ListOwnApplicationsUseCase(repo, opportunities).execute({ volunteerUserId: 'vol1' });
    expect(mine.items[0].opportunity?.title).toBe('Taller de lectura');
    const withdrawn = await new WithdrawApplicationUseCase(repo).execute({ applicationId: application.id, volunteerUserId: 'vol1' });
    expect(withdrawn.status).toBe('withdrawn');
    expect((await repo.getCounts(['opp1']))[0]).toEqual({ opportunityId: 'opp1', total: 0, pendingReview: 0 });
  });

  it('denies a manager from another organization before exposing applicants or changing status', async () => {
    const repo = new MemoryApplications();
    const opportunities = new FakeOpportunities();
    const application = await new ApplyUseCase(repo, new FakeProfiles(), opportunities).execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' });
    const audit = new FakeAudit();
    const list = new ListApplicantsUseCase(repo, new FakeProfiles(), opportunities, audit);
    await expect(list.execute({ opportunityId: 'opp1', managerUserId: 'mgr2', managerOrgId: 'org2' })).rejects.toThrow(UnauthorizedManagerError);
    expect(audit.inputs[0].action).toBe('profile.access_denied');
    const events = new FakeEvents();
    const change = new ChangeApplicationStatusUseCase(repo, events, opportunities);
    await expect(change.execute({ applicationId: application.id, managerOrgId: 'org2', newStatus: 'in_review' })).rejects.toThrow(UnauthorizedManagerError);
    expect(events.events).toHaveLength(0);
    const own = await list.execute({ opportunityId: 'opp1', managerUserId: 'mgr1', managerOrgId: 'org1' });
    expect(own.items[0].profile.userId).toBe('vol1');
    expect(audit.inputs[1].action).toBe('profile.access_granted');
    await change.execute({ applicationId: application.id, managerOrgId: 'org1', newStatus: 'in_review' });
    expect(events.events).toHaveLength(1);
    expect((await repo.getCounts(['opp1']))[0]).toEqual({ opportunityId: 'opp1', total: 1, pendingReview: 0 });
  });

  it('issues a CV URL only for the owning manager and audits both outcomes', async () => {
    const repo = new MemoryApplications();
    const opportunities = new FakeOpportunities();
    const profiles = new FakeProfiles();
    const audit = new FakeAudit();
    const application = await new ApplyUseCase(repo, profiles, opportunities).execute({ opportunityId: 'opp1', volunteerUserId: 'vol1' });
    const getCv = new GetApplicationCvUrlUseCase(repo, opportunities, profiles, audit);
    await expect(getCv.execute({ applicationId: application.id, managerUserId: 'mgr2', managerOrgId: 'org2' })).rejects.toThrow(UnauthorizedManagerError);
    expect(audit.inputs[0].action).toBe('cv.access_denied');
    const result = await getCv.execute({ applicationId: application.id, managerUserId: 'mgr1', managerOrgId: 'org1' });
    expect(result.url).toBe('signed://cv');
    expect(audit.inputs[1].action).toBe('cv.access_granted');
    expect(JSON.stringify(audit.inputs)).not.toContain('signed://cv');
  });
});
