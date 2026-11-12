import type { Actor } from '../../../../shared/domain/actor.js';
import { OpportunityRemovalPort } from '../ports/opportunity-removal.port.js';

/**
 * "Baja directa": the admin removes a published opportunity without a report.
 * The removal is recorded with origin `admin`, so the manager sees the reason
 * and that it was not the outcome of a report.
 */
export class RemoveOpportunityDirectly {
  constructor(private readonly opportunities: OpportunityRemovalPort) {}

  execute(actor: Actor, opportunityId: string, reason: string): Promise<void> {
    return this.opportunities.remove(opportunityId, {
      reason,
      origin: 'admin',
      actorId: actor.userId,
    });
  }
}
