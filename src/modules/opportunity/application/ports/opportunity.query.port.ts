import type {
  Page,
  PageQuery,
} from '../../../../shared/application/pagination.js';
import type {
  OpportunityProps,
  OpportunityStatus,
} from '../../domain/opportunity.js';

/** An opportunity with the names other modules own, read with JOINs (ADR-005). */
export interface OpportunityRecord {
  opportunity: OpportunityProps;
  organization: { id: string; name: string; isActive: boolean };
  /** Names of the chosen district; null while no district is chosen. */
  place: { district: string; province: string; department: string } | null;
}

export interface OpportunityListQuery extends PageQuery {
  status?: OpportunityStatus;
  /** Lima calendar date that separates `published` from `closed`. */
  today: string;
}

/** Read side: newest first, filtered by the derived status. */
export abstract class OpportunityQueryPort {
  abstract findById(id: string): Promise<OpportunityRecord | null>;
  abstract listByOrganization(
    organizationId: string,
    query: OpportunityListQuery,
  ): Promise<Page<OpportunityRecord>>;
  abstract listAll(
    query: OpportunityListQuery,
  ): Promise<Page<OpportunityRecord>>;
}
