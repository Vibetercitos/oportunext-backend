import type { Actor } from '../../../shared/domain/actor.js';
import { ContentScorer, isWithinReach } from '../domain/content-scorer.js';
import { ExplanationBuilder } from '../domain/explanation-builder.js';
import { MatchRanker } from '../domain/match-ranker.js';
import { type CandidateOpportunity, MODEL_VERSION, type VolunteerSnapshot } from '../domain/recommendation.js';
import type {
  AppliedOpportunitiesPort,
  CandidatesPort,
  OpportunityCard,
  RecommendationLogPort,
  VolunteerProfilePort,
} from './ports.js';

export const NO_PROFILE_WARNING = 'Completa tu perfil para recibir recomendaciones.';
export const INCOMPLETE_PROFILE_WARNING = 'Completa tu perfil para mejorar tus recomendaciones.';
export const UNKNOWN_DISTRICT_WARNING =
  'No reconocemos el distrito de tu perfil, así que no podemos medir qué tan cerca te quedan. Elígelo de la lista en tu perfil.';

export interface RecommendationItem {
  /** Id of its log entry, to report the click. */
  id: string;
  opportunity: OpportunityCard;
  score: number;
  reasons: string[];
  warnings: string[];
}

export interface RecommendationsView {
  modelVersion: string;
  profileComplete: boolean;
  warnings: string[];
  items: RecommendationItem[];
}

/**
 * Matching IA, first stage (ADR-018): candidates, content score, ranking with
 * variety of organizations, template explanations, and a log entry for every
 * served recommendation.
 */
export class GetRecommendations {
  private readonly scorer = new ContentScorer();
  private readonly ranker = new MatchRanker();
  private readonly explainer = new ExplanationBuilder();

  constructor(
    private readonly profiles: VolunteerProfilePort,
    private readonly candidates: CandidatesPort,
    private readonly applied: AppliedOpportunitiesPort,
    private readonly log: RecommendationLogPort,
  ) {}

  async execute(actor: Actor): Promise<RecommendationsView> {
    const startedAt = performance.now();
    const profile = await this.profiles.findByUserId(actor.userId);
    if (!profile) {
      return { modelVersion: MODEL_VERSION, profileComplete: false, warnings: [NO_PROFILE_WARNING], items: [] };
    }

    const [catalog, appliedIds] = await Promise.all([
      this.candidates.visibleFor(actor.userId),
      this.applied.idsFor(actor.userId),
    ]);
    const applied = new Set(appliedIds);
    const cards = new Map(catalog.items.filter((card) => !applied.has(card.id)).map((card) => [card.id, card]));
    const candidates = [...cards.values()].map(toCandidate).filter(isWithinReach);
    const volunteer: VolunteerSnapshot = { userId: actor.userId, ...profile, hasDistrict: catalog.hasDistrict };

    const ranked = this.ranker.rank(this.scorer.score(volunteer, candidates));
    // Measured before writing the log: what the Matching costs, not its own trace.
    const latencyMs = Math.round(performance.now() - startedAt);
    const entries = ranked.map((item, index) => ({
      id: crypto.randomUUID(),
      volunteerId: actor.userId,
      opportunityId: item.candidate.id,
      score: item.score,
      components: item.components,
      modelVersion: MODEL_VERSION,
      position: index + 1,
      latencyMs,
    }));
    await this.log.record(entries);

    const warnings = [
      ...(profile.isComplete ? [] : [INCOMPLETE_PROFILE_WARNING]),
      ...(profile.declaresDistrict && !catalog.hasDistrict ? [UNKNOWN_DISTRICT_WARNING] : []),
    ];
    return {
      modelVersion: MODEL_VERSION,
      profileComplete: profile.isComplete,
      warnings,
      items: ranked.map((item, index) => ({
        id: entries[index].id,
        opportunity: cards.get(item.candidate.id)!,
        score: item.score,
        ...this.explainer.explain(volunteer, item),
      })),
    };
  }
}

function toCandidate(card: OpportunityCard): CandidateOpportunity {
  return {
    id: card.id,
    organizationId: card.organization.id,
    category: card.category,
    modality: card.modality,
    timeSlots: card.timeSlots,
    skills: card.skills,
    distanceKm: card.distanceKm,
  };
}
