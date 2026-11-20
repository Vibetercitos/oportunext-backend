import { Injectable } from '@nestjs/common';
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

/** Same contract as `InMemoryProfileFileStorage`, scoped to organizations. */
@Injectable()
export class InMemoryOrganizationFileStorage extends OrganizationFileStoragePort {
  private readonly issued = new Map<
    string,
    { organizationId: string; type: OrganizationFileType }
  >();

  async createUploadTarget(
    input: CreateOrganizationUploadInput,
  ): Promise<OrganizationUploadTarget> {
    this.validate(input);
    const key = `organizations/${input.organizationId}/${input.type}/${crypto.randomUUID()}.${extensionOf(input.contentType)}`;
    this.issued.set(key, { organizationId: input.organizationId, type: input.type });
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
    organizationId: string;
    type: OrganizationFileType;
    key: string;
  }): Promise<void> {
    const record = this.issued.get(params.key);
    if (
      !record ||
      record.organizationId !== params.organizationId ||
      record.type !== params.type
    ) {
      throw new ValidationError([{ field: 'key', message: 'Invalid file key' }]);
    }
  }

  async createReadUrl(key: string): Promise<string> {
    return `memory://read/${key}`;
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
