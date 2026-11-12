import { Controller, Get, Param, Query } from '@nestjs/common';
import type { Page } from '../../../../../shared/application/pagination.js';
import { Clock } from '../../../../../shared/application/clock.port.js';
import { Roles } from '../../../../../shared/security/decorators.js';
import { OpportunityPresenter, type OpportunityView } from '../../../application/opportunity-presenter.js';
import { ListAllOpportunities } from '../../../application/use-cases/opportunity-listing.use-cases.js';
import {
  type ListOpportunitiesQuery,
  listOpportunitiesQuerySchema,
  opportunityIdSchema,
} from './opportunity.schemas.js';

/** Every organization's opportunities, for the admin panel. */
@Roles('admin')
@Controller('admin/opportunities')
export class AdminOpportunitiesController {
  constructor(
    private readonly listAllOpportunities: ListAllOpportunities,
    private readonly presenter: OpportunityPresenter,
    private readonly clock: Clock,
  ) {}

  @Get()
  list(
    @Query({ schema: listOpportunitiesQuerySchema })
    query: ListOpportunitiesQuery,
  ): Promise<Page<OpportunityView>> {
    return this.listAllOpportunities.execute(query);
  }

  @Get(':id')
  detail(@Param('id', { schema: opportunityIdSchema }) id: string): Promise<OpportunityView> {
    return this.presenter.find(id, this.clock.now());
  }
}
