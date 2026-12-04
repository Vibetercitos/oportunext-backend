import { Controller, Get, Param, Query } from '@nestjs/common';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { CurrentActor, OptionalAuth } from '../../../../../shared/security/decorators.js';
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
 * What volunteers see: visible opportunities only. Open to anonymous visitors
 * too, so a shared link shows the opportunity before asking to sign in.
 * Registered after OpportunityController so `/opportunities/mine` wins over
 * `/opportunities/:id`.
 */
@Controller('opportunities')
export class OpportunitySearchController {
  constructor(
    private readonly searchOpportunities: SearchOpportunities,
    private readonly getOpportunityDetail: GetOpportunityDetail,
  ) {}

  @OptionalAuth()
  @Get()
  search(
    @CurrentActor() actor: Actor | undefined,
    @Query({ schema: searchQuerySchema }) query: SearchQueryParams,
  ): Promise<SearchResult> {
    return this.searchOpportunities.execute(actor ?? null, query);
  }

  @OptionalAuth()
  @Get(':id')
  detail(
    @CurrentActor() actor: Actor | undefined,
    @Param('id', { schema: opportunityIdSchema }) id: string,
    @Query({ schema: referenceQuerySchema }) query: ReferenceQueryParams,
  ): Promise<OpportunityDetailView> {
    return this.getOpportunityDetail.execute(actor ?? null, id, query);
  }
}
