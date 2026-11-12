import { OpportunityRemovalPort as PublicOpportunityRemovalPort } from '../../../../opportunity/application/ports/opportunity.port.js';
import {
  OpportunityRemovalPort,
  type RemovalOrigin,
} from '../../../application/ports/opportunity-removal.port.js';

/** Delegates to the public port that `convocatorias/publicacion` exposes. */
export class OpportunityModuleAdapter extends OpportunityRemovalPort {
  constructor(private readonly opportunities: PublicOpportunityRemovalPort) {
    super();
  }

  remove(
    opportunityId: string,
    params: { reason: string; origin: RemovalOrigin; actorId: string },
  ): Promise<void> {
    return this.opportunities.remove(opportunityId, params);
  }
}
