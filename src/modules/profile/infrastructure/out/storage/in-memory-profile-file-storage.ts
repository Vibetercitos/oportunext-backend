import { Injectable } from '@nestjs/common';
import { ValidationError } from '../../../../../shared/domain/application-error.js';
import {
  type CreateProfileUploadInput,
  ProfileFileStoragePort,
  type ProfileUploadTarget,
} from '../../../application/ports/profile-file-storage.port.js';
import type { ProfileFileType } from '../../../domain/profile.js';

const MAX_BYTES: Record<ProfileFileType, number> = {
  cv: 5 * 1024 * 1024,
  profile_photo: 3 * 1024 * 1024,
  banner: 5 * 1024 * 1024,
  gallery: 5 * 1024 * 1024,
};

const ALLOWED_CONTENT_TYPES: Record<ProfileFileType, readonly string[]> = {
  cv: ['application/pdf'],
  profile_photo: ['image/jpeg', 'image/png', 'image/webp'],
  banner: ['image/jpeg', 'image/png', 'image/webp'],
  gallery: ['image/jpeg', 'image/png', 'image/webp'],
};

const FOLDER_BY_TYPE: Record<ProfileFileType, string> = {
  cv: 'cv',
  profile_photo: 'profile-photo',
  banner: 'banner',
  gallery: 'gallery',
};

function extensionOf(contentType: string): string {
  if (contentType === 'application/pdf') return 'pdf';
  if (contentType === 'image/png') return 'png';
  if (contentType === 'image/webp') return 'webp';
  return 'jpg';
}

/**
 * Development adapter with the same contract as presigned object storage. It
 * records issued keys so confirm endpoints can reject arbitrary or cross-user
 * keys. Swapping it for S3 only changes this adapter.
 */
@Injectable()
export class InMemoryProfileFileStorage extends ProfileFileStoragePort {
  private readonly issued = new Map<
    string,
    { userId: string; type: ProfileFileType; contentType: string; sizeBytes: number }
  >();

  async createUploadTarget(
    input: CreateProfileUploadInput,
  ): Promise<ProfileUploadTarget> {
    this.validate(input);
    const key = `profiles/${input.userId}/${FOLDER_BY_TYPE[input.type]}/${crypto.randomUUID()}.${extensionOf(input.contentType)}`;
    this.issued.set(key, {
      userId: input.userId,
      type: input.type,
      contentType: input.contentType,
      sizeBytes: input.sizeBytes,
    });
    return {
      method: 'PUT',
      uploadUrl: `memory://upload/${key}`,
      key,
      expiresInSeconds: 300,
      requiredHeaders: { 'Content-Type': input.contentType },
      fields: {},
    };
  }

  async assertObjectExists(params: {
    userId: string;
    type: ProfileFileType;
    key: string;
  }): Promise<void> {
    const record = this.issued.get(params.key);
    if (
      !record ||
      record.userId !== params.userId ||
      record.type !== params.type
    ) {
      throw new ValidationError([{ field: 'key', message: 'Invalid file key' }]);
    }
  }

  async createReadUrl(key: string): Promise<string> {
    return `memory://read/${key}`;
  }

  private validate(input: CreateProfileUploadInput): void {
    const errors = [];
    if (!ALLOWED_CONTENT_TYPES[input.type].includes(input.contentType)) {
      errors.push({ field: 'contentType', message: 'Unsupported content type' });
    }
    if (input.sizeBytes <= 0 || input.sizeBytes > MAX_BYTES[input.type]) {
      errors.push({ field: 'sizeBytes', message: 'File is too large' });
    }
    if (errors.length > 0) throw new ValidationError(errors);
  }
}
