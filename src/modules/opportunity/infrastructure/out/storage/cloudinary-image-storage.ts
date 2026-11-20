import { Logger } from '@nestjs/common';
import {
  OpportunityImageStoragePort,
  type SignedUpload,
  type UploadedImage,
} from '../../../application/ports/opportunity-image-storage.port.js';
import { IMAGE_FORMATS } from '../../../domain/opportunity.js';
import { ServiceUnavailableError } from '../../../../../shared/domain/application-error.js';
import {
  authOptions,
  type CloudinaryClient,
  type CloudinaryCredentials,
  defaultCloudinaryClient,
  httpCodeOf,
  signRequest,
} from '../../../../../shared/infrastructure/cloudinary.js';

export type { CloudinaryClient, CloudinaryCredentials };
export { signRequest };

export const OPPORTUNITY_IMAGES_ROOT = 'oportunext/opportunities';

/**
 * Signed direct upload to Cloudinary (ADR-017). The account uses dynamic
 * folders, so the signature fixes the full `public_id` (with the
 * opportunity's folder as prefix) and the `asset_folder`; the browser cannot
 * change either without breaking the signature.
 */
export class CloudinaryImageStorage extends OpportunityImageStoragePort {
  private readonly logger = new Logger(CloudinaryImageStorage.name);

  constructor(
    private readonly credentials: CloudinaryCredentials | null,
    private readonly client: CloudinaryClient = defaultCloudinaryClient,
    private readonly nowSeconds: () => number = () =>
      Math.floor(Date.now() / 1000),
  ) {
    super();
  }

  static folderOf(opportunityId: string): string {
    return `${OPPORTUNITY_IMAGES_ROOT}/${opportunityId}`;
  }

  async signUpload(params: { opportunityId: string }): Promise<SignedUpload> {
    const credentials = this.configured();
    const folder = CloudinaryImageStorage.folderOf(params.opportunityId);
    const signed = {
      public_id: `${folder}/${crypto.randomUUID()}`,
      asset_folder: folder,
      allowed_formats: IMAGE_FORMATS.join(','),
      timestamp: String(this.nowSeconds()),
    };
    return {
      uploadUrl: `https://api.cloudinary.com/v1_1/${credentials.cloudName}/image/upload`,
      fields: {
        ...signed,
        api_key: credentials.apiKey,
        signature: signRequest(signed, credentials.apiSecret),
      },
    };
  }

  async findUpload(params: {
    opportunityId: string;
    publicId: string;
  }): Promise<UploadedImage | null> {
    const credentials = this.configured();
    const folder = CloudinaryImageStorage.folderOf(params.opportunityId);
    if (!params.publicId.startsWith(`${folder}/`)) return null;
    try {
      const resource = await this.client.api.resource(params.publicId, {
        resource_type: 'image',
        ...authOptions(credentials),
      });
      if (resource.asset_folder && resource.asset_folder !== folder)
        return null;
      return {
        publicId: resource.public_id,
        format: String(resource.format).toLowerCase(),
        bytes: Number(resource.bytes),
      };
    } catch (error) {
      if (httpCodeOf(error) === 404) return null;
      throw error;
    }
  }

  url(publicId: string): string {
    const credentials = this.configured();
    return this.client.url(publicId, {
      cloud_name: credentials.cloudName,
      secure: true,
      analytics: false,
      transformation: [
        { fetch_format: 'auto', quality: 'auto', crop: 'limit', width: 1600 },
      ],
    });
  }

  async delete(publicId: string): Promise<void> {
    const credentials = this.configured();
    try {
      await this.client.uploader.destroy(publicId, {
        resource_type: 'image',
        invalidate: true,
        ...authOptions(credentials),
      });
    } catch (error) {
      this.logger.warn(`Could not delete image ${publicId}: ${String(error)}`);
      throw error;
    }
  }

  private configured(): CloudinaryCredentials {
    if (!this.credentials) throw new ServiceUnavailableError('Image storage');
    return this.credentials;
  }
}
