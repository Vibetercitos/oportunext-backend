import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import type { Actor } from '../../../../../shared/domain/actor.js';
import {
  CurrentActor,
  Roles,
} from '../../../../../shared/security/decorators.js';
import type { OwnerProfileView } from '../../../application/profile-presenter.js';
import {
  ConfirmProfileCv,
  ConfirmProfileImage,
  DeleteProfileImage,
  RequestProfileFileUpload,
} from '../../../application/use-cases/profile-files.use-cases.js';
import { GetOwnProfile } from '../../../application/use-cases/get-own-profile.use-case.js';
import { SaveOwnProfile } from '../../../application/use-cases/save-own-profile.use-case.js';
import type { ProfileUploadTarget } from '../../../application/ports/profile-file-storage.port.js';
import type { ProfileImageType } from '../../../domain/profile.js';
import {
  type ConfirmFileBody,
  confirmFileSchema,
  type ConfirmImageBody,
  confirmImageSchema,
  type ImageUploadRequestBody,
  imageUploadRequestSchema,
  type SaveProfileBody,
  saveProfileSchema,
  type UploadRequestBody,
  uploadRequestSchema,
} from './profile.schemas.js';

@Roles('volunteer')
@Controller('perfil')
export class ProfileController {
  constructor(
    private readonly getOwnProfile: GetOwnProfile,
    private readonly saveOwnProfile: SaveOwnProfile,
    private readonly requestUpload: RequestProfileFileUpload,
    private readonly confirmCv: ConfirmProfileCv,
    private readonly confirmImage: ConfirmProfileImage,
    private readonly deleteImage: DeleteProfileImage,
  ) {}

  @Get()
  get(@CurrentActor() actor: Actor): Promise<OwnerProfileView> {
    return this.getOwnProfile.execute(actor);
  }

  @Put()
  save(
    @CurrentActor() actor: Actor,
    @Body({ schema: saveProfileSchema }) body: SaveProfileBody,
  ): Promise<OwnerProfileView> {
    return this.saveOwnProfile.execute(actor, body);
  }

  @Post('cv/upload-url')
  requestCvUpload(
    @CurrentActor() actor: Actor,
    @Body({ schema: uploadRequestSchema }) body: UploadRequestBody,
  ): Promise<ProfileUploadTarget> {
    return this.requestUpload.execute(actor, 'cv', body);
  }

  @Post('cv/confirmar')
  confirmCvUpload(
    @CurrentActor() actor: Actor,
    @Body({ schema: confirmFileSchema }) body: ConfirmFileBody,
  ): Promise<OwnerProfileView> {
    return this.confirmCv.execute(actor, body.key);
  }

  @Post('imagenes/upload-url')
  requestImageUpload(
    @CurrentActor() actor: Actor,
    @Body({ schema: imageUploadRequestSchema }) body: ImageUploadRequestBody,
  ): Promise<ProfileUploadTarget> {
    return this.requestUpload.execute(actor, body.type, body);
  }

  @Post('imagenes/confirmar')
  confirmImageUpload(
    @CurrentActor() actor: Actor,
    @Body({ schema: confirmImageSchema }) body: ConfirmImageBody,
  ): Promise<OwnerProfileView> {
    return this.confirmImage.execute(
      actor,
      body.type as ProfileImageType,
      body.key,
    );
  }

  @Delete('imagenes/:imageId')
  @HttpCode(HttpStatus.OK)
  removeImage(
    @CurrentActor() actor: Actor,
    @Param('imageId') imageId: string,
  ): Promise<OwnerProfileView> {
    return this.deleteImage.execute(actor, imageId);
  }
}
