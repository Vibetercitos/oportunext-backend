import type { ObjectLiteral, SelectQueryBuilder } from 'typeorm';

/**
 * The one definition of which opportunities a volunteer sees: published, not
 * past their end date (external ones without a deadline stay until their
 * source drops them) and, if native, of an active organization.
 *
 * Shared by the search (TypeOrmOpportunitySearch) and the embedding job
 * (TypeOrmOpportunityEmbeddings) so both always cover the same set.
 *
 * Expects the builder to have `opportunities` as `o` and its organization
 * LEFT JOINed (read only) as `org`. Binds the `today` parameter.
 */
export function whereVisible<T extends ObjectLiteral>(
  builder: SelectQueryBuilder<T>,
  today: string,
): SelectQueryBuilder<T> {
  return builder
    .andWhere(`o.status = 'published'`)
    .andWhere(
      `(o.end_date >= :today OR (o.origin = 'external' AND o.end_date IS NULL))`,
      { today },
    )
    .andWhere(`(o.origin = 'external' OR org.is_active = true)`);
}
