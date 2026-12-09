import type { Cause } from '../../../shared/domain/cause.js';

/**
 * Rules of the semantic search (openspec add-busqueda-semantica): the texts
 * the E5 model reads and the fusion of the full-text and semantic rankings.
 */

/** Constant of Reciprocal Rank Fusion (Cormack, Clarke and Büttcher, 2009). */
export const RRF_K = 60;

/**
 * Best full-text matches that enter the fusion: beyond a few hundred, RRF
 * barely scores them, and it bounds the cost of a common word ("beca").
 */
export const FULL_TEXT_CANDIDATES = 500;

/** Nearest opportunities taken from the semantic ranking before the fusion. */
export const SEMANTIC_CANDIDATES = 30;

/**
 * Minimum cosine similarity for a semantic candidate. E5 scores sit close
 * together, so it was calibrated with `npm run eval:search` (9/12/2026): from
 * 0.78 to 0.82 MRR@10 stays at 0.960 while the results per search drop from
 * 9.9 to 7.6; at 0.84 it falls to 0.900.
 */
export const SEMANTIC_MIN_SIMILARITY = 0.82;

/** The search answers by words alone if the query vector takes longer. */
export const QUERY_EMBEDDING_TIMEOUT_MS = 1500;

/** Characters of the description that enter the passage (~400 tokens). */
const DESCRIPTION_CHARS = 1400;

const CAUSE_LABELS: Record<Cause, string> = {
  education: 'Educación',
  environment: 'Medio ambiente',
  health: 'Salud',
  culture: 'Cultura',
  animals: 'Animales',
  food: 'Alimentación',
};

export interface PassageSource {
  title: string;
  category: Cause | null;
  skills: string[];
  description: string | null;
}

/** E5 needs the `query: ` prefix on what the volunteer types. */
export function queryText(text: string): string {
  return `query: ${text.trim()}`;
}

/** E5 needs the `passage: ` prefix on the indexed documents. */
export function passageText(source: PassageSource): string {
  const parts = [
    source.title.trim(),
    source.category ? CAUSE_LABELS[source.category] : '',
    source.skills.join(', '),
    (source.description ?? '').trim().slice(0, DESCRIPTION_CHARS),
  ].filter((part) => part.length > 0);
  return `passage: ${parts.join('. ')}`;
}

/**
 * Fuses rankings of ids, best first: score = Σ 1 / (RRF_K + rank), rank
 * from 1. Ties keep the order of the earlier ranking, then the id.
 */
export function reciprocalRankFusion(rankings: string[][]): string[] {
  const score = new Map<string, number>();
  const firstSeen = new Map<string, number>();
  let seen = 0;
  for (const ranking of rankings) {
    ranking.forEach((id, index) => {
      score.set(id, (score.get(id) ?? 0) + 1 / (RRF_K + index + 1));
      if (!firstSeen.has(id)) firstSeen.set(id, seen++);
    });
  }
  return [...score.keys()].sort(
    (a, b) =>
      score.get(b)! - score.get(a)! ||
      firstSeen.get(a)! - firstSeen.get(b)! ||
      a.localeCompare(b),
  );
}
