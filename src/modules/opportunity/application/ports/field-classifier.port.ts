import type { OpportunityField } from '../../domain/opportunity-field.js';

export interface FieldClassification {
  /** [] when the classifier is not sure (the opportunity stays unclassified). */
  fields: OpportunityField[];
  /** Highest probability; null when only the keyword rules answered. */
  confidence: number | null;
  /** The model that answered: the trained one, or the rules as fallback. */
  modelVersion: string;
}

/**
 * Assigns the academic fields of an opportunity from its title and
 * institution (add-clasificacion-areas, D2-D4).
 */
export abstract class FieldClassifierPort {
  /**
   * Version this classifier answers with right now. Stored classifications of
   * another version are computed again by the job.
   */
  abstract readonly modelVersion: string;

  /** Below this confidence a classification goes to the administrator's review queue. */
  abstract readonly reviewThreshold: number;

  abstract classify(
    title: string,
    institution: string | null,
  ): Promise<FieldClassification>;
}
