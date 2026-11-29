import { describe, expect, it } from 'vitest';
import { ContentScorer, isWithinReach } from '../../src/modules/recommendation/domain/content-scorer.js';
import { MatchRanker } from '../../src/modules/recommendation/domain/match-ranker.js';
import { type CandidateOpportunity, MODEL_VERSION } from '../../src/modules/recommendation/domain/recommendation.js';
import { CATALOG, distanceKm, type EvalVolunteer, VOLUNTEERS } from './dataset.js';

/**
 * Minimum average precision@5 of the Matching IA over the evaluation set.
 * Measured with the current model and rounded down to 0.05. A change that
 * improves the weights raises it in the same commit; one that lowers the
 * measured value below it fails CI. Detail: `npm run eval:matching`.
 *
 * content-v1 (26/11/2026): precision@3 = 1.000, precision@5 = 0.711 of a
 * possible 0.733.
 * content-v1.1 (29/11/2026, single catalog of causes): same values. The set
 * has no profile that depends on the "animals" cause to rank; that fix is
 * covered by the ContentScorer unit tests.
 */
const MIN_PRECISION_AT_5 = 0.7;

const scorer = new ContentScorer();
const ranker = new MatchRanker();

/** Same pipeline as GetRecommendations, without the database. */
function recommend(volunteer: EvalVolunteer): string[] {
  const candidates: CandidateOpportunity[] = CATALOG.map(({ title: _title, location, ...candidate }) => ({
    ...candidate,
    distanceKm: volunteer.district && location ? distanceKm(volunteer.district, location) : null,
  })).filter(isWithinReach);
  const snapshot = {
    userId: volunteer.name,
    skills: volunteer.skills,
    interests: volunteer.interests,
    availability: volunteer.availability,
    hasDistrict: volunteer.district !== null,
    isComplete: true,
  };
  return ranker.rank(scorer.score(snapshot, candidates)).map((item) => item.candidate.id);
}

/** Relevant opportunities in the first k recommendations, over k. */
function precisionAt(k: number, ranked: string[], relevant: string[]): number {
  return ranked.slice(0, k).filter((id) => relevant.includes(id)).length / k;
}

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

describe(`Evaluación fuera de línea del Matching IA (${MODEL_VERSION})`, () => {
  const results = VOLUNTEERS.map((volunteer) => {
    const ranked = recommend(volunteer);
    return {
      volunteer: volunteer.name,
      top5: ranked.slice(0, 5).map((id) => (volunteer.relevant.includes(id) ? `${id}✓` : id)).join(' '),
      p3: precisionAt(3, ranked, volunteer.relevant),
      p5: precisionAt(5, ranked, volunteer.relevant),
    };
  });
  const p3 = average(results.map((result) => result.p3));
  const p5 = average(results.map((result) => result.p5));
  // With fewer than 5 relevant opportunities a profile cannot reach 1.
  const ceiling = average(VOLUNTEERS.map((volunteer) => Math.min(volunteer.relevant.length, 5) / 5));

  it('cada perfil tiene al menos 3 convocatorias relevantes que existen en el catálogo', () => {
    const ids = new Set(CATALOG.map((item) => item.id));
    for (const volunteer of VOLUNTEERS) {
      expect(volunteer.relevant.length, volunteer.name).toBeGreaterThanOrEqual(3);
      for (const id of volunteer.relevant) expect(ids.has(id), `${volunteer.name}: ${id}`).toBe(true);
    }
  });

  it(`la precision@5 promedio alcanza el mínimo registrado (${MIN_PRECISION_AT_5})`, () => {
    if (process.env.EVAL_VERBOSE) {
      console.table(results.map((result) => ({ ...result, p3: result.p3.toFixed(2), p5: result.p5.toFixed(2) })));
      console.log(`precision@3 = ${p3.toFixed(3)} · precision@5 = ${p5.toFixed(3)} (máximo posible ${ceiling.toFixed(3)}) · mínimo = ${MIN_PRECISION_AT_5}`);
    }
    expect(p5).toBeGreaterThanOrEqual(MIN_PRECISION_AT_5);
  });
});
