/** Where a removal comes from: a confirmed report or the admin's own decision. */
export type RemovalOrigin = 'report' | 'admin';

/**
 * Takes a published opportunity down. Implemented over the public port of
 * `convocatorias/publicacion`: moderation never writes the opportunity table.
 */
export abstract class OpportunityRemovalPort {
  abstract remove(
    opportunityId: string,
    params: { reason: string; origin: RemovalOrigin; actorId: string },
  ): Promise<void>;
}
