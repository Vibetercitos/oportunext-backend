import type { Actor } from '../../../shared/domain/actor.js';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../shared/domain/application-error.js';
import type { LocationPort } from '../../location/application/ports/location.port.js';
import type { Opportunity } from '../domain/opportunity.js';
import type { OpportunityRepositoryPort } from './ports/opportunity.repository.port.js';

/** Loading rules shared by every use case a manager runs on one opportunity. */
export class OpportunityAccess {
  constructor(
    private readonly opportunities: OpportunityRepositoryPort,
    private readonly locations: LocationPort,
  ) {}

  /** 404 if it does not exist, 403 if it belongs to another organization. */
  async owned(actor: Actor, id: string): Promise<Opportunity> {
    const opportunity = await this.opportunities.findById(id);
    if (!opportunity) throw new NotFoundError('Opportunity');
    if (!opportunity.isOwnedBy(actor.orgId)) throw new ForbiddenError();
    return opportunity;
  }

  /** The district must come from the INEI territorial division. */
  async assertKnownDistrict(opportunity: Opportunity): Promise<void> {
    const code = opportunity.location?.districtCode;
    if (code && !(await this.locations.findDistrict(code))) {
      throw new ValidationError([
        { field: 'location.districtCode', message: 'Unknown district' },
      ]);
    }
  }
}
