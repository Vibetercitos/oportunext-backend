import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { CurrentActor, Roles } from '../../../../../shared/security/decorators.js';
import type { OrganizationProfileView } from '../../../application/organization-profile-presenter.js';
import { GetOrganizationProfile } from '../../../application/use-cases/get-organization-profile.use-case.js';
import {
  ConfirmOrganizationGalleryImage,
  ConfirmOrganizationLogo,
  RequestOrganizationFileUpload,
} from '../../../application/use-cases/organization-files.use-cases.js';
import { UpdateOrganizationProfile } from '../../../application/use-cases/update-organization-profile.use-case.js';
import type { OrganizationUploadTarget } from '../../../application/ports/organization-file-storage.port.js';
import {
  type ConfirmOrganizationFileBody,
  confirmOrganizationFileSchema,
  idSchema,
  type OrganizationProfileBody,
  organizationProfileSchema,
  type OrganizationUploadRequestBody,
  organizationUploadRequestSchema,
} from './identity.schemas.js';

@Controller('organizaciones')
export class OrganizationProfileController {
  constructor(
    private readonly getProfile: GetOrganizationProfile,
    private readonly updateProfile: UpdateOrganizationProfile,
    private readonly requestUpload: RequestOrganizationFileUpload,
    private readonly confirmLogo: ConfirmOrganizationLogo,
    private readonly confirmGalleryImage: ConfirmOrganizationGalleryImage,
  ) {}

  @Get(':id')
  get(
    @Param('id', { schema: idSchema }) id: string,
  ): Promise<OrganizationProfileView> {
    return this.getProfile.execute(id);
  }

  @Roles('manager')
  @Put(':id')
  update(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: organizationProfileSchema }) body: OrganizationProfileBody,
  ): Promise<OrganizationProfileView> {
    return this.updateProfile.execute(actor, id, body);
  }

  @Roles('manager')
  @Post(':id/imagenes/upload-url')
  requestImageUpload(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: organizationUploadRequestSchema })
    body: OrganizationUploadRequestBody,
  ): Promise<OrganizationUploadTarget> {
    return this.requestUpload.execute(actor, id, body.type, body);
  }

  @Roles('manager')
  @Post(':id/imagenes/logo/confirmar')
  confirmLogoUpload(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: confirmOrganizationFileSchema }) body: ConfirmOrganizationFileBody,
  ): Promise<OrganizationProfileView> {
    return this.confirmLogo.execute(actor, id, body.key);
  }

  @Roles('manager')
  @Post(':id/imagenes/galeria/confirmar')
  confirmGalleryUpload(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: confirmOrganizationFileSchema }) body: ConfirmOrganizationFileBody,
  ): Promise<OrganizationProfileView> {
    return this.confirmGalleryImage.execute(actor, id, body.key);
  }
}
