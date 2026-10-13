import type { Clock } from '../../../../shared/application/clock.port.js';
import {
  OrganizationOpportunitiesPort,
  type PublishedOpportunity,
} from '../../../identity/application/ports/organization-opportunities.port.js';
import { limaDate } from '../../domain/opportunity.js';
import type { OpportunitySearchPort } from '../ports/opportunity-search.port.js';

/**
 * Implements identity's port for the organization profile: its visible
 * opportunities, with `area` = the category value (`education`…).
 */
export class VisibleOpportunitiesOfOrganization extends OrganizationOpportunitiesPort {
  constructor(
    private readonly search: OpportunitySearchPort,
    private readonly clock: Clock,
  ) {
    super();
  }

  async publishedBy(organizationId: string): Promise<PublishedOpportunity[]> {
    const items = await this.search.visibleOfOrganization(
      organizationId,
      limaDate(this.clock.now()),
    );
    return items.map(({ id, title, category }) => ({
      id,
      title,
      area: category ?? '',
    }));
  }
}
