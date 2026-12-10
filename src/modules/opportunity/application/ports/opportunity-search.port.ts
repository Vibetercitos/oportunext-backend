import type { Funding, OpportunityOrigin, OpportunityType, StudyLevel } from '../../domain/opportunity-kind.js';
import type { OpportunityField } from '../../domain/opportunity-field.js';
import type {
  Page,
  PageQuery,
} from '../../../../shared/application/pagination.js';
import type {
  OpportunityCategory,
  OpportunityModality,
  TimeSlot,
} from '../../domain/opportunity.js';

export interface GeoPoint {
  lat: number;
  lng: number;
}

export const SEARCH_RADII_KM = [5, 10, 25, 50] as const;
export type SearchRadiusKm = (typeof SEARCH_RADII_KM)[number];

export interface SearchCriteria extends PageQuery {
  text: string | null;
  categories: OpportunityCategory[];
  modalities: OpportunityModality[];
  /** Matches when it shares at least one slot. */
  timeSlots: TimeSlot[];
  /** Period that must overlap the opportunity's start and end dates. */
  from: string | null;
  to: string | null;
  /** The most specific INEI area chosen. */
  area: { level: 'department' | 'province' | 'district'; code: string } | null;
  /** With an area filter, also return remote opportunities. */
  includeRemote: boolean;
  /** "Cerca de mí": only in-person or hybrid, inside the radius, by distance. */
  near: { point: GeoPoint; radiusKm: SearchRadiusKm } | null;
  /** Lima calendar date: published and ending today or later are visible. */
  today: string;
  /** Kinds to include (ADR-023); empty or absent = all. */
  types?: OpportunityType[];
  /**
   * Calendar of deadlines: only opportunities whose deadline (end date) falls
   * in this range, soonest first. Null = no deadline filter.
   */
  deadline?: { from: string; to: string } | null;
  /**
   * Academic fields (add-clasificacion-areas): opportunities that share one of
   * them or are open to any field. Empty or absent = no filter.
   */
  fields?: OpportunityField[];
  /** Only one origin; absent = both. Recommendations use native only. */
  origin?: OpportunityOrigin;
  /**
   * With text: the vector of the query, to add the opportunities nearest in
   * meaning and order by relevance (RRF). Absent = words only.
   */
  semantic?: SemanticQuery;
}

export interface SemanticQuery {
  vector: number[];
  /** Only vectors of this model are compared. */
  modelVersion: string;
  /** Nearest opportunities taken before the fusion. */
  candidates: number;
  /** Minimum cosine similarity of a candidate. */
  minSimilarity: number;
}

/** An opportunity as volunteers see it; never internal data. */
export interface OpportunitySummaryRecord {
  id: string;
  title: string;
  category: OpportunityCategory | null;
  modality: OpportunityModality | null;
  timeSlots: TimeSlot[];
  schedule: string | null;
  startDate: string | null;
  endDate: string | null;
  slots: number | null;
  skills: string[];
  /** Null for external opportunities, which have an institution instead. */
  organization: { id: string; name: string } | null;
  origin: OpportunityOrigin;
  type: OpportunityType;
  institutionName: string | null;
  officialUrl: string | null;
  funding: Funding | null;
  destinationCountry: string | null;
  studyLevels: StudyLevel[];
  eligibility: string | null;
  /** The deadline (`endDate`) was estimated from the previous cycle of the source. */
  deadlineEstimated: boolean;
  /** Academic fields; [] when not classified (native ones are never classified). */
  fields: OpportunityField[];
  place: { district: string; province: string; department: string } | null;
  point: GeoPoint | null;
  coverPublicId: string | null;
  distanceKm: number | null;
  publishedAt: Date;
}

export interface OpportunityDetailRecord extends OpportunitySummaryRecord {
  description: string | null;
  requirements: string | null;
  address: string | null;
  galleryPublicIds: string[];
}

/**
 * Read side for volunteers. Visible = published, not past its end date and,
 * if native, of an active organization; external ones without a deadline
 * stay visible until their source stops publishing them.
 */
export abstract class OpportunitySearchPort {
  abstract search(
    criteria: SearchCriteria,
  ): Promise<Page<OpportunitySummaryRecord>>;

  /** Null when it is not visible; `from` adds the distance. */
  abstract findVisible(
    id: string,
    today: string,
    from: GeoPoint | null,
  ): Promise<OpportunityDetailRecord | null>;

  abstract visibleOfOrganization(
    organizationId: string,
    today: string,
  ): Promise<OpportunitySummaryRecord[]>;
}
