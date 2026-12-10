import { Body, Controller, Get, HttpCode, Param, Put, Query } from '@nestjs/common';
import type { Page } from '../../../../../shared/application/pagination.js';
import { Clock } from '../../../../../shared/application/clock.port.js';
import { Roles } from '../../../../../shared/security/decorators.js';
import { OpportunityPresenter, type OpportunityView } from '../../../application/opportunity-presenter.js';
import { ListAllOpportunities } from '../../../application/use-cases/opportunity-listing.use-cases.js';
import type { FieldReviewItem } from '../../../application/ports/opportunity-field.repository.port.js';
import {
  CorrectOpportunityFields,
  ListFieldReviewQueue,
} from '../../../application/use-cases/opportunity-field-review.use-cases.js';
import {
  type FieldCorrectionBody,
  type FieldReviewQuery,
  type ListOpportunitiesQuery,
  fieldCorrectionSchema,
  fieldReviewQuerySchema,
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
    private readonly fieldReviewQueue: ListFieldReviewQueue,
    private readonly correctFields: CorrectOpportunityFields,
  ) {}

  @Get()
  list(
    @Query({ schema: listOpportunitiesQuerySchema })
    query: ListOpportunitiesQuery,
  ): Promise<Page<OpportunityView>> {
    return this.listAllOpportunities.execute(query);
  }

  /** Declared before `:id`, which would otherwise match "field-review". */
  @Get('field-review')
  fieldReview(
    @Query({ schema: fieldReviewQuerySchema }) query: FieldReviewQuery,
  ): Promise<Page<FieldReviewItem>> {
    return this.fieldReviewQueue.execute(query);
  }

  /** Sets the academic fields by hand: the classifier never changes them again. */
  @Put(':id/fields')
  @HttpCode(204)
  async setFields(
    @Param('id', { schema: opportunityIdSchema }) id: string,
    @Body({ schema: fieldCorrectionSchema }) body: FieldCorrectionBody,
  ): Promise<void> {
    await this.correctFields.execute(id, body.fields);
  }

  @Get(':id')
  detail(@Param('id', { schema: opportunityIdSchema }) id: string): Promise<OpportunityView> {
    return this.presenter.find(id, this.clock.now());
  }
}
