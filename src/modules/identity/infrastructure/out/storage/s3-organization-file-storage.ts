import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ValidationError } from '../../../../../shared/domain/application-error.js';
import {
  type CreateOrganizationUploadInput,
  type OrganizationFileType,
  OrganizationFileStoragePort,
  type OrganizationUploadTarget,
} from '../../../application/ports/organization-file-storage.port.js';

const MAX_BYTES: Record<OrganizationFileType, number> = {
  logo: 3 * 1024 * 1024,
  gallery: 5 * 1024 * 1024,
};

const ALLOWED_CONTENT_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

function extensionOf(contentType: string): string {
  if (contentType === 'image/png') return 'png';
  if (contentType === 'image/webp') return 'webp';
  return 'jpg';
}

/**
 * Same bucket as `S3ProfileFileStorage` (AWS_S3_PROFILE_BUCKET) under a
 * different key prefix — sharing infrastructure, not domain, across modules.
 */
export class S3OrganizationFileStorage extends OrganizationFileStoragePort {
  private readonly expiresInSeconds = 300;
  private readonly client: S3Client;

  constructor(
    private readonly bucket: string,
    region: string,
  ) {
    super();
    this.client = new S3Client({ region });
  }

  async createUploadTarget(
    input: CreateOrganizationUploadInput,
  ): Promise<OrganizationUploadTarget> {
    this.validate(input);
    const key = `organizations/${input.organizationId}/${input.type}/${crypto.randomUUID()}.${extensionOf(input.contentType)}`;
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: input.contentType,
      ContentLength: input.sizeBytes,
    });
    return {
      method: 'PUT',
      uploadUrl: await getSignedUrl(this.client, command, {
        expiresIn: this.expiresInSeconds,
      }),
      key,
      expiresInSeconds: this.expiresInSeconds,
      requiredHeaders: { 'Content-Type': input.contentType },
      fields: {},
    };
  }

  async assertObjectExists(params: {
    organizationId: string;
    type: OrganizationFileType;
    key: string;
  }): Promise<void> {
    const prefix = `organizations/${params.organizationId}/${params.type}/`;
    if (!params.key.startsWith(prefix)) {
      throw new ValidationError([{ field: 'key', message: 'Invalid file key' }]);
    }
    let object;
    try {
      object = await this.client.send(
        new HeadObjectCommand({ Bucket: this.bucket, Key: params.key }),
      );
    } catch {
      throw new ValidationError([{ field: 'key', message: 'Invalid file key' }]);
    }
    const errors = [];
    if (object.ContentType && !ALLOWED_CONTENT_TYPES.includes(object.ContentType)) {
      errors.push({ field: 'contentType', message: 'Unsupported content type' });
    }
    if (
      object.ContentLength !== undefined &&
      object.ContentLength > MAX_BYTES[params.type]
    ) {
      errors.push({ field: 'sizeBytes', message: 'File is too large' });
    }
    if (errors.length > 0) throw new ValidationError(errors);
  }

  async createReadUrl(key: string): Promise<string> {
    return await getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      { expiresIn: this.expiresInSeconds },
    );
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
