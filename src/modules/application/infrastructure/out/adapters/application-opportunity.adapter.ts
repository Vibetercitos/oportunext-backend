import { OpportunityPort as PublicOpportunityPort } from '../../../../opportunity/application/ports/opportunity.port.js';
import { OpportunityQueryPort } from '../../../../opportunity/application/ports/opportunity.query.port.js';
import {
  OpportunityPort,
  type OpportunitySnapshot,
} from '../../../application/ports/opportunity.port.js';

/** Translates the opportunities module's public read ports for applications. */
export class ApplicationOpportunityAdapter extends OpportunityPort {
  constructor(
    private readonly publicPort: PublicOpportunityPort,
    private readonly query: OpportunityQueryPort,
  ) {
    super();
  }

  async findById(id: string): Promise<OpportunitySnapshot | null> {
    const [opportunity, record] = await Promise.all([
      this.publicPort.findForApplication(id),
      this.query.findById(id),
    ]);
    if (!opportunity || !record) return null;
    return {
      id: opportunity.id,
      organizationId: opportunity.organizationId,
      status: opportunity.status,
      acceptsApplications: opportunity.acceptsApplications,
      organizationIsActive: record.organization.isActive,
      title: opportunity.title,
      organizationName: record.organization.name,
      category: record.opportunity.category ?? '',
    };
  }

  async findByIds(ids: string[]): Promise<OpportunitySnapshot[]> {
    const opportunities = await Promise.all(ids.map((id) => this.findById(id)));
    return opportunities.filter((item): item is OpportunitySnapshot => item !== null);
  }
}
