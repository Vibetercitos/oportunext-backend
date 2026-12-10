import { createHash } from 'node:crypto';
import type { Clock } from '../../../../shared/application/clock.port.js';
import { fieldPassage } from '../../domain/opportunity-field.js';
import { limaDate } from '../../domain/opportunity.js';
import type { FieldClassifierPort } from '../ports/field-classifier.port.js';
import type {
  FieldClassificationRecord,
  OpportunityFieldRepositoryPort,
} from '../ports/opportunity-field.repository.port.js';

export interface FieldClassificationReport {
  classified: number;
  unchanged: number;
  /** Of the classified ones, how many the classifier left without a field. */
  unclassified: number;
}

/** Lets pending requests run between two opportunities (the job shares the embedder). */
function yieldToRequests(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function fieldInputHash(
  title: string,
  institution: string | null,
): string {
  return createHash('sha256')
    .update(fieldPassage(title, institution))
    .digest('hex');
}

/**
 * Job of the academic-field classifier (add-clasificacion-areas, D6): classifies,
 * outside any request, every visible external opportunity whose title,
 * institution or classifier version changed. Manual corrections are never
 * candidates. Running it again without changes writes nothing.
 */
export class ClassifyOpportunityFields {
  constructor(
    private readonly repository: OpportunityFieldRepositoryPort,
    private readonly classifier: FieldClassifierPort,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<FieldClassificationReport> {
    const candidates = await this.repository.candidates(
      limaDate(this.clock.now()),
    );
    const report: FieldClassificationReport = {
      classified: 0,
      unchanged: 0,
      unclassified: 0,
    };
    for (const candidate of candidates) {
      const inputHash = fieldInputHash(candidate.title, candidate.institution);
      if (
        candidate.inputHash === inputHash &&
        candidate.modelVersion === this.classifier.modelVersion
      ) {
        report.unchanged++;
        continue;
      }
      if (report.classified > 0) await yieldToRequests();
      const result = await this.classifier.classify(
        candidate.title,
        candidate.institution,
      );
      const record: FieldClassificationRecord = {
        opportunityId: candidate.id,
        fields: result.fields,
        confidence: result.confidence,
        modelVersion: result.modelVersion,
        inputHash,
        classifiedAt: this.clock.now(),
      };
      await this.repository.saveClassifications([record]);
      report.classified++;
      if (result.fields.length === 0) report.unclassified++;
    }
    return report;
  }
}
