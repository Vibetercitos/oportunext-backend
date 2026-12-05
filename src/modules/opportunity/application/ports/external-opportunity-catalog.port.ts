import type { Funding, OpportunityType, StudyLevel } from '../../domain/opportunity-kind.js';

export type { Funding, OpportunityType, StudyLevel } from '../../domain/opportunity-kind.js';

/**
 * An opportunity of another institution, normalized by a source connector.
 * Only facts and a summary written by oXtunity; never personal data.
 */
export interface ExternalOpportunityInput {
  /** Stable id within the source (its own id, or the normalized official URL). */
  sourceKey: string;
  type: OpportunityType;
  title: string;
  institutionName: string;
  officialUrl: string;
  summary: string;
  requirements: string | null;
  /** Application deadline (YYYY-MM-DD); null when it changes every year or is not published. */
  deadline: string | null;
  /** True when the source only published last cycle's date and this one repeats it a year later. */
  deadlineEstimated: boolean;
  funding: Funding | null;
  destinationCountry: string | null;
  studyLevels: StudyLevel[];
  /** Who can apply, in plain Spanish (for example "Nacionales de América Latina"). */
  eligibility: string | null;
  remote: boolean;
}

export interface IngestionResult {
  created: number;
  updated: number;
  retired: number;
}

/**
 * Public write port for `ingestion`: keeps the external opportunities of a
 * source in sync with what the source publishes today.
 */
export abstract class ExternalOpportunityCatalogPort {
  /** Upserts by (source, sourceKey) and retires the ones of that source no longer published. */
  abstract sync(source: string, items: ExternalOpportunityInput[], now: Date): Promise<IngestionResult>;
}
