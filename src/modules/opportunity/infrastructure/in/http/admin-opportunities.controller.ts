import { Controller, Get, Query } from '@nestjs/common';
import type { Page } from '../../../../../shared/application/pagination.js';
import { Roles } from '../../../../../shared/security/decorators.js';
import type { OpportunityView } from '../../../application/opportunity-presenter.js';
import { ListAllOpportunities } from '../../../application/use-cases/opportunity-listing.use-cases.js';
import {
  type ListOpportunitiesQuery,
  listOpportunitiesQuerySchema,
} from './opportunity.schemas.js';

/** Every organization's opportunities, for the admin panel. */
@Roles('admin')
@Controller('admin/opportunities')
export class AdminOpportunitiesController {
  constructor(private readonly listAllOpportunities: ListAllOpportunities) {}

  @Get()
  list(
    @Query({ schema: listOpportunitiesQuerySchema })
    query: ListOpportunitiesQuery,
  ): Promise<Page<OpportunityView>> {
    return this.listAllOpportunities.execute(query);
  }
}
