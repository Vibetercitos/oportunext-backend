import type { Application } from '../../domain/application.js';
import type { ApplicationRepositoryPort, ApplicationListFilter, ApplicationStatusCounts, PaginatedResult } from '../ports/application.repository.port.js';
import type { OpportunityPort } from '../ports/opportunity.port.js';

export interface OwnApplicationView {
  application: Application;
  opportunity: { title: string; organizationName: string; category: string } | null;
}

export class ListOwnApplicationsUseCase {
  constructor(
    private readonly applications: ApplicationRepositoryPort,
    private readonly opportunities: OpportunityPort,
  ) {}

  async execute(input: { volunteerUserId: string; page?: number; pageSize?: number; filter?: ApplicationListFilter }): Promise<PaginatedResult<OwnApplicationView> & { counts: ApplicationStatusCounts }> {
    const page = Math.max(1, input.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, input.pageSize ?? 20));
    const [result, counts] = await Promise.all([
      this.applications.findByVolunteerId(input.volunteerUserId, page, pageSize, input.filter ?? 'all'),
      this.applications.getStatusCountsByVolunteer(input.volunteerUserId),
    ]);
    const opportunities = await this.opportunities.findByIds([...new Set(result.items.map((item) => item.opportunityId))]);
    const byId = new Map(opportunities.map((item) => [item.id, item]));
    return {
      ...result,
      counts,
      items: result.items.map((application) => {
        const opportunity = byId.get(application.opportunityId);
        return {
          application,
          opportunity: opportunity ? {
            title: opportunity.title,
            organizationName: opportunity.organizationName,
            category: opportunity.category,
          } : null,
        };
      }),
    };
  }
}
