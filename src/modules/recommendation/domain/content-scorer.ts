import { type Cause, toCause } from '../../../shared/domain/cause.js';
import {
  type CandidateOpportunity,
  MAX_DISTANCE_KM,
  type ScoredOpportunity,
  type VolunteerSnapshot,
  WEIGHTS,
} from './recommendation.js';
import { cosine, inverseDocumentFrequency, tokenize, weigh } from './tf-idf.js';

/**
 * Hard filter (ADR-018): an in-person or hybrid opportunity farther than
 * MAX_DISTANCE_KM is not a candidate. A remote one, or one whose distance is
 * unknown (no district in the profile), always is.
 */
export function isWithinReach(candidate: CandidateOpportunity): boolean {
  if (candidate.modality === 'remote' || candidate.distanceKm === null) return true;
  return candidate.distanceKm <= MAX_DISTANCE_KM;
}

/**
 * Content score from 0 to 100: TF-IDF similarity of skills plus the cause,
 * schedule and distance matches, weighted by WEIGHTS (model `content-v1.1`).
 */
export class ContentScorer {
  score(volunteer: VolunteerSnapshot, candidates: CandidateOpportunity[]): ScoredOpportunity[] {
    const documents = candidates.map((candidate) => tokenize(candidate.skills.join(' ')));
    const idf = inverseDocumentFrequency(documents);
    const unseenIdf = Math.log(1 + candidates.length) + 1;
    const volunteerTokens = tokenize(volunteer.skills.join(' '));
    const volunteerVector = weigh(volunteerTokens, idf, unseenIdf);
    const volunteerWords = new Set(volunteerTokens);
    // Interests and categories share the single catalog of causes.
    const categories = new Set(volunteer.interests.map(toCause).filter((cause) => cause !== null));

    return candidates.map((candidate, index) => {
      const components = {
        skills: cosine(volunteerVector, weigh(documents[index], idf, unseenIdf)),
        cause: candidate.category !== null && categories.has(candidate.category as Cause) ? 1 : 0,
        schedule: scheduleMatch(volunteer.availability, candidate.timeSlots),
        distance: distanceMatch(candidate),
      };
      const total =
        WEIGHTS.skills * components.skills +
        WEIGHTS.cause * components.cause +
        WEIGHTS.schedule * components.schedule +
        WEIGHTS.distance * components.distance;
      const shares = (skill: string) => tokenize(skill).some((word) => volunteerWords.has(word));
      return {
        candidate,
        score: Math.round(total * 100),
        components,
        matchedSkills: candidate.skills.filter(shares),
        missingSkills: candidate.skills.filter((skill) => !shares(skill)),
      };
    });
  }
}

function scheduleMatch(availability: string | null, timeSlots: string[]): number {
  if (availability === 'flexible') return 1;
  if (availability === null || timeSlots.length === 0) return 0.5;
  return timeSlots.includes(availability) ? 1 : 0;
}

function distanceMatch(candidate: CandidateOpportunity): number {
  if (candidate.modality === 'remote') return 0.7;
  if (candidate.distanceKm === null) return 0.5;
  return Math.max(0, 1 - candidate.distanceKm / MAX_DISTANCE_KM);
}
