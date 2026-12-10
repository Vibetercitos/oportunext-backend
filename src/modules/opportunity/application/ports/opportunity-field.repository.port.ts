import type {
  Page,
  PageQuery,
} from '../../../../shared/application/pagination.js';
import type { OpportunityField } from '../../domain/opportunity-field.js';

/** A visible external opportunity whose fields the classifier owns (not manual). */
export interface FieldCandidate {
  id: string;
  title: string;
  institution: string | null;
  /** Hash of the passage of the stored classification, if any. */
  inputHash: string | null;
  modelVersion: string | null;
}

export interface FieldClassificationRecord {
  opportunityId: string;
  fields: OpportunityField[];
  confidence: number | null;
  modelVersion: string;
  inputHash: string;
  classifiedAt: Date;
}

/** An item of the administrator's review queue. */
export interface FieldReviewItem {
  id: string;
  title: string;
  institution: string | null;
  source: string | null;
  officialUrl: string | null;
  fields: OpportunityField[];
  confidence: number | null;
  modelVersion: string | null;
  classifiedAt: Date | null;
}

/**
 * The academic-field columns of `opportunities` (add-clasificacion-areas, D5),
 * written only through this port: the classifier job and the administrator's
 * correction. The ingestion upsert never touches them.
 */
export abstract class OpportunityFieldRepositoryPort {
  /** External opportunities visible on that Lima date, except manual ones. */
  abstract candidates(today: string): Promise<FieldCandidate[]>;

  /** Stores the job's classifications; never overwrites a manual one. */
  abstract saveClassifications(
    records: FieldClassificationRecord[],
  ): Promise<void>;

  /**
   * Visible external opportunities classified by the model that are
   * unclassified or below the review threshold, least confident first.
   */
  abstract reviewQueue(
    threshold: number,
    today: string,
    page: PageQuery,
  ): Promise<Page<FieldReviewItem>>;

  /** Origin of the opportunity, or null when it does not exist. */
  abstract originOf(id: string): Promise<'native' | 'external' | null>;

  /** An administrator's correction: `field_source = manual`. */
  abstract saveManual(
    id: string,
    fields: OpportunityField[],
    at: Date,
  ): Promise<void>;
}
