import type { Clock } from '../../../../shared/application/clock.port.js';
import type { Actor } from '../../../../shared/domain/actor.js';
import { ForbiddenError } from '../../../../shared/domain/application-error.js';
import {
  Opportunity,
  type OpportunityInput,
} from '../../domain/opportunity.js';
import type { OpportunityAccess } from '../opportunity-access.js';
import type {
  OpportunityPresenter,
  OpportunityView,
} from '../opportunity-presenter.js';
import type { OpportunityRepositoryPort } from '../ports/opportunity.repository.port.js';

/** Draft of the manager's organization; only the title is required. */
export class CreateOpportunity {
  constructor(
    private readonly opportunities: OpportunityRepositoryPort,
    private readonly access: OpportunityAccess,
    private readonly presenter: OpportunityPresenter,
    private readonly clock: Clock,
  ) {}

  async execute(
    actor: Actor,
    input: OpportunityInput,
  ): Promise<OpportunityView> {
    if (!actor.orgId) throw new ForbiddenError();
    const now = this.clock.now();
    const opportunity = Opportunity.createDraft({
      id: crypto.randomUUID(),
      organizationId: actor.orgId,
      createdBy: actor.userId,
      input,
      now,
    });
    await this.access.assertKnownDistrict(opportunity);
    await this.opportunities.insert(opportunity);
    return this.presenter.find(opportunity.id, now);
  }
}

/** A published opportunity keeps every publication rule after the edit. */
export class UpdateOpportunity {
  constructor(
    private readonly opportunities: OpportunityRepositoryPort,
    private readonly access: OpportunityAccess,
    private readonly presenter: OpportunityPresenter,
    private readonly clock: Clock,
  ) {}

  async execute(
    actor: Actor,
    id: string,
    input: OpportunityInput,
  ): Promise<OpportunityView> {
    const now = this.clock.now();
    const opportunity = await this.access.owned(actor, id);
    opportunity.update(input, now);
    await this.access.assertKnownDistrict(opportunity);
    await this.opportunities.update(opportunity);
    return this.presenter.find(id, now);
  }
}

export class PublishOpportunity {
  constructor(
    private readonly opportunities: OpportunityRepositoryPort,
    private readonly access: OpportunityAccess,
    private readonly presenter: OpportunityPresenter,
    private readonly clock: Clock,
  ) {}

  async execute(actor: Actor, id: string): Promise<OpportunityView> {
    const now = this.clock.now();
    const opportunity = await this.access.owned(actor, id);
    opportunity.publish(now);
    await this.access.assertKnownDistrict(opportunity);
    await this.opportunities.update(opportunity);
    return this.presenter.find(id, now);
  }
}

export class GetOwnOpportunity {
  constructor(
    private readonly access: OpportunityAccess,
    private readonly presenter: OpportunityPresenter,
    private readonly clock: Clock,
  ) {}

  async execute(actor: Actor, id: string): Promise<OpportunityView> {
    await this.access.owned(actor, id);
    return this.presenter.find(id, this.clock.now());
  }
}
