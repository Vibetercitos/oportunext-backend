import { Logger } from '@nestjs/common';
import {
  ServiceUnavailableError,
  ValidationError,
} from '../../../../../shared/domain/application-error.js';
import {
  authOptions,
  type CloudinaryClient,
  type CloudinaryCredentials,
  defaultCloudinaryClient,
  httpCodeOf,
  signRequest,
} from '../../../../../shared/infrastructure/cloudinary.js';
import {
  type CreateProfileUploadInput,
  ProfileFileStoragePort,
  type ProfileUploadTarget,
} from '../../../application/ports/profile-file-storage.port.js';
import type { ProfileFileType } from '../../../domain/profile.js';

export const PROFILE_FILES_ROOT = 'oportunext/profiles';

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

/** Formats as Cloudinary reports them (JPEG is `jpg`). */
const ALLOWED_FORMATS: Record<ProfileFileType, readonly string[]> = {
  cv: ['pdf'],
  profile_photo: ['jpg', 'png', 'webp'],
  banner: ['jpg', 'png', 'webp'],
  gallery: ['jpg', 'png', 'webp'],
};

const FOLDER_BY_TYPE: Record<ProfileFileType, string> = {
  cv: 'cv',
  profile_photo: 'profile-photo',
  banner: 'banner',
  gallery: 'gallery',
};

/** Cloudinary accepts a signed upload for one hour after its timestamp. */
const SIGNATURE_TTL_SECONDS = 3600;
const CV_LINK_TTL_SECONDS = 300;

/**
 * Volunteer files on Cloudinary, all private (`authenticated`, ADR-003). The
 * browser uploads with a signed form; the signature fixes `public_id` and
 * `asset_folder` inside the volunteer's folder. Images are read through signed
 * URLs; the CV, which Cloudinary stores as a PDF image, through a download
 * link that expires.
 */
export class CloudinaryProfileFileStorage extends ProfileFileStoragePort {
  private readonly logger = new Logger(CloudinaryProfileFileStorage.name);

  constructor(
    private readonly credentials: CloudinaryCredentials | null,
    private readonly client: CloudinaryClient = defaultCloudinaryClient,
    private readonly nowSeconds: () => number = () =>
      Math.floor(Date.now() / 1000),
  ) {
    super();
  }

  static folderOf(userId: string, type: ProfileFileType): string {
    return `${PROFILE_FILES_ROOT}/${userId}/${FOLDER_BY_TYPE[type]}`;
  }

  async createUploadTarget(
    input: CreateProfileUploadInput,
  ): Promise<ProfileUploadTarget> {
    const credentials = this.configured();
    this.validate(input);
    const folder = CloudinaryProfileFileStorage.folderOf(input.userId, input.type);
    const key = `${folder}/${crypto.randomUUID()}`;
    const signed = {
      public_id: key,
      asset_folder: folder,
      allowed_formats: ALLOWED_FORMATS[input.type].join(','),
      type: 'authenticated',
      timestamp: String(this.nowSeconds()),
    };
    return {
      method: 'POST',
      uploadUrl: `https://api.cloudinary.com/v1_1/${credentials.cloudName}/image/upload`,
      key,
      expiresInSeconds: SIGNATURE_TTL_SECONDS,
      requiredHeaders: {},
      fields: {
        ...signed,
        api_key: credentials.apiKey,
        signature: signRequest(signed, credentials.apiSecret),
      },
    };
  }

  async assertObjectExists(params: {
    userId: string;
    type: ProfileFileType;
    key: string;
  }): Promise<void> {
    const credentials = this.configured();
    const folder = CloudinaryProfileFileStorage.folderOf(params.userId, params.type);
    if (!params.key.startsWith(`${folder}/`)) throw invalidKey();

    let resource;
    try {
      resource = await this.client.api.resource(params.key, {
        resource_type: 'image',
        type: 'authenticated',
        ...authOptions(credentials),
      });
    } catch (error) {
      if (httpCodeOf(error) === 404) throw invalidKey();
      throw error;
    }

    const errors = [];
    if (resource.asset_folder && resource.asset_folder !== folder) {
      errors.push({ field: 'key', message: 'Invalid file key' });
    }
    if (!ALLOWED_FORMATS[params.type].includes(String(resource.format).toLowerCase())) {
      errors.push({ field: 'contentType', message: 'Unsupported content type' });
    }
    if (Number(resource.bytes) > MAX_BYTES[params.type]) {
      errors.push({ field: 'sizeBytes', message: 'File is too large' });
    }
    if (errors.length > 0) {
      await this.deleteQuietly(params.key, credentials);
      throw new ValidationError(errors);
    }
  }

  async createReadUrl(key: string): Promise<string> {
    const credentials = this.configured();
    if (isCv(key)) {
      // No `attachment`: the PDF opens inline, so the manager can preview it.
      const options = {
        ...authOptions(credentials),
        resource_type: 'image',
        type: 'authenticated',
        expires_at: this.nowSeconds() + CV_LINK_TTL_SECONDS,
      } as Parameters<CloudinaryClient['utils']['private_download_url']>[2];
      return this.client.utils.private_download_url(key, 'pdf', options);
    }
    return this.client.url(key, {
      ...authOptions(credentials),
      type: 'authenticated',
      sign_url: true,
      secure: true,
      analytics: false,
      transformation: [
        { fetch_format: 'auto', quality: 'auto', crop: 'limit', width: 1600 },
      ],
    });
  }

  private async deleteQuietly(
    key: string,
    credentials: CloudinaryCredentials,
  ): Promise<void> {
    try {
      await this.client.uploader.destroy(key, {
        resource_type: 'image',
        type: 'authenticated',
        invalidate: true,
        ...authOptions(credentials),
      });
    } catch (error) {
      this.logger.warn(`Could not delete rejected file ${key}: ${String(error)}`);
    }
  }

  private configured(): CloudinaryCredentials {
    if (!this.credentials) throw new ServiceUnavailableError('File storage');
    return this.credentials;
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

function isCv(key: string): boolean {
  return key.split('/')[3] === FOLDER_BY_TYPE.cv;
}

function invalidKey(): ValidationError {
  return new ValidationError([{ field: 'key', message: 'Invalid file key' }]);
}
