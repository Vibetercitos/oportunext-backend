import type { Clock } from '../../../../shared/application/clock.port.js';
import { NotFoundError } from '../../../../shared/domain/application-error.js';
import type { RemovalOrigin } from '../../domain/opportunity.js';
import {
  type OpportunityForApplication,
  OpportunityPort,
  OpportunityRemovalPort,
} from '../ports/opportunity.port.js';
import type { OpportunityRepositoryPort } from '../ports/opportunity.repository.port.js';

export class OpportunityDirectory extends OpportunityPort {
  constructor(
    private readonly opportunities: OpportunityRepositoryPort,
    private readonly clock: Clock,
  ) {
    super();
  }

  async findForApplication(
    id: string,
  ): Promise<OpportunityForApplication | null> {
    const opportunity = await this.opportunities.findById(id);
    if (!opportunity) return null;
    const now = this.clock.now();
    return {
      id: opportunity.id,
      organizationId: opportunity.organizationId,
      title: opportunity.title,
      status: opportunity.statusAt(now),
      acceptsApplications: opportunity.acceptsApplicationsAt(now),
    };
  }
}

/** "Dar de baja": run by `moderacion` after a confirmed report or an admin decision. */
export class RemoveOpportunity extends OpportunityRemovalPort {
  constructor(
    private readonly opportunities: OpportunityRepositoryPort,
    private readonly clock: Clock,
  ) {
    super();
  }

  async remove(
    id: string,
    params: { reason: string; origin: RemovalOrigin; actorId: string },
  ): Promise<void> {
    const opportunity = await this.opportunities.findById(id);
    if (!opportunity) throw new NotFoundError('Opportunity');
    opportunity.remove(params, this.clock.now());
    await this.opportunities.update(opportunity);
  }
}
