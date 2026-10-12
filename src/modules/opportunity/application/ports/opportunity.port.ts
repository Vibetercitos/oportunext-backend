import type {
  OpportunityStatus,
  RemovalOrigin,
} from '../../domain/opportunity.js';

export interface OpportunityForApplication {
  id: string;
  organizationId: string;
  title: string;
  status: OpportunityStatus;
  /** Published and not past its end date. */
  acceptsApplications: boolean;
}

/** Public port for `postulaciones`: the only way it reads opportunities. */
export abstract class OpportunityPort {
  abstract findForApplication(
    id: string,
  ): Promise<OpportunityForApplication | null>;
}

/**
 * Public port for `moderacion`. Only a published opportunity can be removed;
 * otherwise it throws OPPORTUNITY_NOT_EDITABLE.
 */
export abstract class OpportunityRemovalPort {
  abstract remove(
    id: string,
    params: { reason: string; origin: RemovalOrigin; actorId: string },
  ): Promise<void>;
}
