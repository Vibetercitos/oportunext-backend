import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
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

export class S3ProfileFileStorage extends ProfileFileStoragePort {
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
    input: CreateProfileUploadInput,
  ): Promise<ProfileUploadTarget> {
    this.validate(input);
    const key = `profiles/${input.userId}/${FOLDER_BY_TYPE[input.type]}/${crypto.randomUUID()}.${extensionOf(input.contentType)}`;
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
    userId: string;
    type: ProfileFileType;
    key: string;
  }): Promise<void> {
    const prefix = `profiles/${params.userId}/${FOLDER_BY_TYPE[params.type]}/`;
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
    if (
      object.ContentType &&
      !ALLOWED_CONTENT_TYPES[params.type].includes(object.ContentType)
    ) {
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
