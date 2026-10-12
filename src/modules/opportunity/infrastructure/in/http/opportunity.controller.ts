import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { Page } from '../../../../../shared/application/pagination.js';
import type { Actor } from '../../../../../shared/domain/actor.js';
import {
  CurrentActor,
  RateLimit,
  Roles,
} from '../../../../../shared/security/decorators.js';
import type { OpportunityView } from '../../../application/opportunity-presenter.js';
import type { SignedUpload } from '../../../application/ports/opportunity-image-storage.port.js';
import {
  GeocodeAddress,
  type GeocodeResult,
} from '../../../application/use-cases/geocode-address.use-case.js';
import {
  CreateOpportunity,
  GetOwnOpportunity,
  PublishOpportunity,
  UpdateOpportunity,
} from '../../../application/use-cases/opportunity-editing.use-cases.js';
import {
  ConfirmImage,
  RemoveImage,
  RequestImageUpload,
} from '../../../application/use-cases/opportunity-images.use-cases.js';
import { ListOwnOpportunities } from '../../../application/use-cases/opportunity-listing.use-cases.js';
import {
  type ConfirmImageBody,
  confirmImageSchema,
  createOpportunitySchema,
  type GeocodeBody,
  geocodeSchema,
  type ListOpportunitiesQuery,
  listOpportunitiesQuerySchema,
  type OpportunityBody,
  opportunityIdSchema,
  type UploadSignatureBody,
  uploadSignatureSchema,
  updateOpportunitySchema,
} from './opportunity.schemas.js';

/** Managers prepare and publish the opportunities of their organization. */
@Roles('manager')
@Controller('opportunities')
export class OpportunityController {
  constructor(
    private readonly createOpportunity: CreateOpportunity,
    private readonly updateOpportunity: UpdateOpportunity,
    private readonly publishOpportunity: PublishOpportunity,
    private readonly getOwnOpportunity: GetOwnOpportunity,
    private readonly listOwnOpportunities: ListOwnOpportunities,
    private readonly geocodeAddress: GeocodeAddress,
    private readonly requestImageUpload: RequestImageUpload,
    private readonly confirmImage: ConfirmImage,
    private readonly removeImage: RemoveImage,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(
    @CurrentActor() actor: Actor,
    @Body({ schema: createOpportunitySchema }) body: OpportunityBody,
  ): Promise<OpportunityView> {
    return this.createOpportunity.execute(actor, body);
  }

  @Get('mine')
  mine(
    @CurrentActor() actor: Actor,
    @Query({ schema: listOpportunitiesQuerySchema })
    query: ListOpportunitiesQuery,
  ): Promise<Page<OpportunityView>> {
    return this.listOwnOpportunities.execute(actor, query);
  }

  @Get('mine/:id')
  findMine(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: opportunityIdSchema }) id: string,
  ): Promise<OpportunityView> {
    return this.getOwnOpportunity.execute(actor, id);
  }

  /** Only when the manager presses "Ubicar": Nominatim forbids autocomplete. */
  @Post('geocode')
  @HttpCode(HttpStatus.OK)
  @RateLimit('geocode')
  geocode(
    @Body({ schema: geocodeSchema }) body: GeocodeBody,
  ): Promise<GeocodeResult> {
    return this.geocodeAddress.execute(body);
  }

  @Patch(':id')
  update(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: opportunityIdSchema }) id: string,
    @Body({ schema: updateOpportunitySchema }) body: OpportunityBody,
  ): Promise<OpportunityView> {
    return this.updateOpportunity.execute(actor, id, body);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  publish(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: opportunityIdSchema }) id: string,
  ): Promise<OpportunityView> {
    return this.publishOpportunity.execute(actor, id);
  }

  @Post(':id/images/upload-signature')
  @HttpCode(HttpStatus.OK)
  uploadSignature(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: opportunityIdSchema }) id: string,
    @Body({ schema: uploadSignatureSchema }) body: UploadSignatureBody,
  ): Promise<SignedUpload> {
    return this.requestImageUpload.execute(actor, id, body.kind);
  }

  @Post(':id/images')
  @HttpCode(HttpStatus.OK)
  addImage(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: opportunityIdSchema }) id: string,
    @Body({ schema: confirmImageSchema }) body: ConfirmImageBody,
  ): Promise<OpportunityView> {
    return this.confirmImage.execute(actor, id, body);
  }

  @Delete(':id/images/:imageId')
  deleteImage(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: opportunityIdSchema }) id: string,
    @Param('imageId', { schema: opportunityIdSchema }) imageId: string,
  ): Promise<OpportunityView> {
    return this.removeImage.execute(actor, id, imageId);
  }
}
