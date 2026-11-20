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
  type CreateOrganizationUploadInput,
  type OrganizationFileType,
  OrganizationFileStoragePort,
  type OrganizationUploadTarget,
} from '../../../application/ports/organization-file-storage.port.js';

export const ORGANIZATION_FILES_ROOT = 'oportunext/organizations';

const MAX_BYTES: Record<OrganizationFileType, number> = {
  logo: 3 * 1024 * 1024,
  gallery: 5 * 1024 * 1024,
};

const ALLOWED_CONTENT_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

/** Formats as Cloudinary reports them (JPEG is `jpg`). */
const ALLOWED_FORMATS: readonly string[] = ['jpg', 'png', 'webp'];

/** Cloudinary accepts a signed upload for one hour after its timestamp. */
const SIGNATURE_TTL_SECONDS = 3600;

/**
 * Organization logo and gallery on Cloudinary. They are public, like the
 * opportunity images (ADR-017): any signed-in user sees an organization's
 * profile. The signature fixes `public_id` and `asset_folder` inside the
 * organization's folder.
 */
export class CloudinaryOrganizationFileStorage extends OrganizationFileStoragePort {
  private readonly logger = new Logger(CloudinaryOrganizationFileStorage.name);

  constructor(
    private readonly credentials: CloudinaryCredentials | null,
    private readonly client: CloudinaryClient = defaultCloudinaryClient,
    private readonly nowSeconds: () => number = () =>
      Math.floor(Date.now() / 1000),
  ) {
    super();
  }

  static folderOf(organizationId: string, type: OrganizationFileType): string {
    return `${ORGANIZATION_FILES_ROOT}/${organizationId}/${type}`;
  }

  async createUploadTarget(
    input: CreateOrganizationUploadInput,
  ): Promise<OrganizationUploadTarget> {
    const credentials = this.configured();
    this.validate(input);
    const folder = CloudinaryOrganizationFileStorage.folderOf(
      input.organizationId,
      input.type,
    );
    const key = `${folder}/${crypto.randomUUID()}`;
    const signed = {
      public_id: key,
      asset_folder: folder,
      allowed_formats: ALLOWED_FORMATS.join(','),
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
    organizationId: string;
    type: OrganizationFileType;
    key: string;
  }): Promise<void> {
    const credentials = this.configured();
    const folder = CloudinaryOrganizationFileStorage.folderOf(
      params.organizationId,
      params.type,
    );
    if (!params.key.startsWith(`${folder}/`)) throw invalidKey();

    let resource;
    try {
      resource = await this.client.api.resource(params.key, {
        resource_type: 'image',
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
    if (!ALLOWED_FORMATS.includes(String(resource.format).toLowerCase())) {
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
    return this.client.url(key, {
      cloud_name: credentials.cloudName,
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
        invalidate: true,
        ...authOptions(credentials),
      });
    } catch (error) {
      this.logger.warn(`Could not delete rejected image ${key}: ${String(error)}`);
    }
  }

  private configured(): CloudinaryCredentials {
    if (!this.credentials) throw new ServiceUnavailableError('Image storage');
    return this.credentials;
  }

  private validate(input: CreateOrganizationUploadInput): void {
    const errors = [];
    if (!ALLOWED_CONTENT_TYPES.includes(input.contentType)) {
      errors.push({ field: 'contentType', message: 'Unsupported content type' });
    }
    if (input.sizeBytes <= 0 || input.sizeBytes > MAX_BYTES[input.type]) {
      errors.push({ field: 'sizeBytes', message: 'File is too large' });
    }
    if (errors.length > 0) throw new ValidationError(errors);
  }
}

function invalidKey(): ValidationError {
  return new ValidationError([{ field: 'key', message: 'Invalid file key' }]);
}
