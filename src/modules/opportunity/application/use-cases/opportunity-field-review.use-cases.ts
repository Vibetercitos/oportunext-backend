import type { Clock } from '../../../../shared/application/clock.port.js';
import type {
  Page,
  PageQuery,
} from '../../../../shared/application/pagination.js';
import {
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/application-error.js';
import { assertValidFields } from '../../domain/opportunity-field.js';
import { limaDate } from '../../domain/opportunity.js';
import type { FieldClassifierPort } from '../ports/field-classifier.port.js';
import type {
  FieldReviewItem,
  OpportunityFieldRepositoryPort,
} from '../ports/opportunity-field.repository.port.js';

/**
 * Administrator's review queue (add-clasificacion-areas): what the classifier
 * left without a field or below its review threshold, least confident first.
 */
export class ListFieldReviewQueue {
  constructor(
    private readonly repository: OpportunityFieldRepositoryPort,
    private readonly classifier: FieldClassifierPort,
    private readonly clock: Clock,
  ) {}

  execute(page: PageQuery): Promise<Page<FieldReviewItem>> {
    return this.repository.reviewQueue(
      this.classifier.reviewThreshold,
      limaDate(this.clock.now()),
      page,
    );
  }
}

/**
 * An administrator sets the fields of an external opportunity. They become
 * `manual`: the job and the ingestion never change them again.
 */
export class CorrectOpportunityFields {
  constructor(
    private readonly repository: OpportunityFieldRepositoryPort,
    private readonly clock: Clock,
  ) {}

  async execute(id: string, fields: string[]): Promise<void> {
    if (fields.length === 0) {
      throw new ValidationError([
        { field: 'fields', message: 'At least one academic field' },
      ]);
    }
    assertValidFields(fields);
    const origin = await this.repository.originOf(id);
    if (origin === null) throw new NotFoundError('Opportunity');
    if (origin !== 'external') {
      throw new ValidationError([
        {
          field: 'id',
          message: 'Only external opportunities have academic fields',
        },
      ]);
    }
    await this.repository.saveManual(id, fields, this.clock.now());
  }
}
