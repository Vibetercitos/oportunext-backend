import type { Opportunity } from '../../domain/opportunity.js';

/** Writes go through the aggregate; images are saved together with it. */
export abstract class OpportunityRepositoryPort {
  abstract findById(id: string): Promise<Opportunity | null>;
  abstract insert(opportunity: Opportunity): Promise<void>;
  abstract update(opportunity: Opportunity): Promise<void>;
}
