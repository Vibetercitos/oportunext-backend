import { ApplicationError } from '../../../shared/domain/application-error.js';

/** Closed by expiry or removed: nothing can change it anymore. */
export class OpportunityNotEditableError extends ApplicationError {
  readonly kind = 'conflict';
  readonly code = 'OPPORTUNITY_NOT_EDITABLE';

  constructor() {
    super('Opportunity can no longer be changed');
  }
}
