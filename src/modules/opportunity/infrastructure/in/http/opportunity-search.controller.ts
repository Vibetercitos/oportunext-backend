import { Controller, Get, Param, Query } from '@nestjs/common';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { CurrentActor } from '../../../../../shared/security/decorators.js';
import {
  GetOpportunityDetail,
  type OpportunityDetailView,
  SearchOpportunities,
  type SearchResult,
} from '../../../application/use-cases/opportunity-search.use-cases.js';
import {
  opportunityIdSchema,
  type ReferenceQueryParams,
  referenceQuerySchema,
  type SearchQueryParams,
  searchQuerySchema,
} from './opportunity.schemas.js';

/**
 * What volunteers see: visible opportunities only, for any signed-in user.
 * Registered after OpportunityController so `/opportunities/mine` wins over
 * `/opportunities/:id`.
 */
@Controller('opportunities')
export class OpportunitySearchController {
  constructor(
    private readonly searchOpportunities: SearchOpportunities,
    private readonly getOpportunityDetail: GetOpportunityDetail,
  ) {}

  @Get()
  search(
    @CurrentActor() actor: Actor,
    @Query({ schema: searchQuerySchema }) query: SearchQueryParams,
  ): Promise<SearchResult> {
    return this.searchOpportunities.execute(actor, query);
  }

  @Get(':id')
  detail(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: opportunityIdSchema }) id: string,
    @Query({ schema: referenceQuerySchema }) query: ReferenceQueryParams,
  ): Promise<OpportunityDetailView> {
    return this.getOpportunityDetail.execute(actor, id, query);
  }
}
