import type { ScoreComponents } from '../domain/recommendation.js';

/** The opportunity as the search shows it, so the frontend reuses its card. */
export interface OpportunityCard {
  id: string;
  title: string;
  category: string | null;
  modality: 'in_person' | 'hybrid' | 'remote' | null;
  timeSlots: string[];
  schedule: string | null;
  startDate: string | null;
  endDate: string | null;
  slots: number | null;
  skills: string[];
  organization: { id: string; name: string };
  place: { district: string; province: string; department: string } | null;
  point: { lat: number; lng: number } | null;
  coverImage: { url: string } | null;
  distanceKm: number | null;
  publishedAt: Date;
}

export interface VolunteerProfileData {
  skills: string[];
  interests: string[];
  availability: string | null;
  isComplete: boolean;
}

export abstract class VolunteerProfilePort {
  /** Null when the volunteer has not created a profile yet. */
  abstract findByUserId(userId: string): Promise<VolunteerProfileData | null>;
}

export interface CandidateList {
  /** Whether distances were measured from the profile's district. */
  hasDistrict: boolean;
  items: OpportunityCard[];
}

export abstract class CandidatesPort {
  /** Visible opportunities today, with the distance to the profile's district. */
  abstract visibleFor(userId: string): Promise<CandidateList>;
}

export abstract class AppliedOpportunitiesPort {
  /** Opportunities the volunteer already applied to, in any status. */
  abstract idsFor(userId: string): Promise<string[]>;
}

export interface RecommendationLogEntry {
  volunteerId: string;
  opportunityId: string;
  score: number;
  components: ScoreComponents;
  modelVersion: string;
}

export abstract class RecommendationLogPort {
  abstract record(entries: RecommendationLogEntry[]): Promise<void>;
}
