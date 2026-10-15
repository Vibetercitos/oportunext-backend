import type { Clock } from '../../../../shared/application/clock.port.js';
import type { ApplicationCountPort } from '../../../application/application/ports/application-count.port.js';
import type {
  Page,
  PageQuery,
} from '../../../../shared/application/pagination.js';
import type { Actor } from '../../../../shared/domain/actor.js';
import { ForbiddenError } from '../../../../shared/domain/application-error.js';
import { limaDate, type OpportunityStatus } from '../../domain/opportunity.js';
import type {
  OpportunityPresenter,
  OpportunityView,
} from '../opportunity-presenter.js';
import type { OpportunityQueryPort } from '../ports/opportunity.query.port.js';

export interface ListOpportunitiesInput extends PageQuery {
  status?: OpportunityStatus;
}

/** "Mis convocatorias": every status, only the manager's organization. */
export class ListOwnOpportunities {
  constructor(
    private readonly queries: OpportunityQueryPort,
    private readonly presenter: OpportunityPresenter,
    private readonly clock: Clock,
    private readonly counts?: ApplicationCountPort,
  ) {}

  async execute(
    actor: Actor,
    input: ListOpportunitiesInput,
  ): Promise<Page<OpportunityView>> {
    if (!actor.orgId) throw new ForbiddenError();
    const now = this.clock.now();
    const page = await this.queries.listByOrganization(actor.orgId, {
      ...input,
      today: limaDate(now),
    });
    const presented = this.presenter.presentPage(page, now);
    if (!this.counts) return presented;
    const counts = await this.counts.getCounts(page.items.map((item) => item.opportunity.id));
    const byId = new Map(counts.map((item) => [item.opportunityId, item]));
    return {
      ...presented,
      items: presented.items.map((item) => ({
        ...item,
        applicationCounts: {
          total: byId.get(item.id)?.total ?? 0,
          pendingReview: byId.get(item.id)?.pendingReview ?? 0,
        },
      })),
    };
  }
}

/** Every organization; the admin role is checked by the HTTP guard. */
export class ListAllOpportunities {
  constructor(
    private readonly queries: OpportunityQueryPort,
    private readonly presenter: OpportunityPresenter,
    private readonly clock: Clock,
  ) {}

  async execute(input: ListOpportunitiesInput): Promise<Page<OpportunityView>> {
    const now = this.clock.now();
    const page = await this.queries.listAll({ ...input, today: limaDate(now) });
    return this.presenter.presentPage(page, now);
  }
}
