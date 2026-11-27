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
  /** Whether the profile names a department, province and district (recognized or not). */
  declaresDistrict: boolean;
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
  id: string;
  volunteerId: string;
  opportunityId: string;
  score: number;
  components: ScoreComponents;
  modelVersion: string;
  /** 1-based place in the served list. */
  position: number;
  /** Time to compute the whole list, the same in all its entries (RNF-09). */
  latencyMs: number;
}

export abstract class RecommendationLogPort {
  abstract record(entries: RecommendationLogEntry[]): Promise<void>;
}

export abstract class RecommendationFeedbackPort {
  /** Sets the first click of the volunteer's recommendation; false if nothing changed. */
  abstract markClicked(id: string, volunteerId: string, at: Date): Promise<boolean>;
  /** Whether the recommendation exists and belongs to the volunteer. */
  abstract existsFor(id: string, volunteerId: string): Promise<boolean>;
}
