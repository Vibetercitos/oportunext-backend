import {
  MAX_PER_ORGANIZATION,
  MAX_RECOMMENDATIONS,
  MIN_SCORE,
  type ScoredOpportunity,
} from './recommendation.js';

/**
 * Keeps the opportunities above MIN_SCORE, best first, with at most
 * MAX_PER_ORGANIZATION per organization so one cannot fill the list.
 */
export class MatchRanker {
  rank(scored: ScoredOpportunity[]): ScoredOpportunity[] {
    const ordered = scored
      .filter((item) => item.score >= MIN_SCORE)
      .sort(
        (left, right) =>
          right.score - left.score ||
          (left.candidate.distanceKm ?? Infinity) - (right.candidate.distanceKm ?? Infinity) ||
          left.candidate.id.localeCompare(right.candidate.id),
      );
    const perOrganization = new Map<string, number>();
    const ranked: ScoredOpportunity[] = [];
    for (const item of ordered) {
      const taken = perOrganization.get(item.candidate.organizationId) ?? 0;
      if (taken >= MAX_PER_ORGANIZATION) continue;
      perOrganization.set(item.candidate.organizationId, taken + 1);
      ranked.push(item);
      if (ranked.length === MAX_RECOMMENDATIONS) break;
    }
    return ranked;
  }
}
