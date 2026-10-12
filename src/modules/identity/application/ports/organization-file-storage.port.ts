export type OrganizationFileType = 'logo' | 'gallery';

export interface CreateOrganizationUploadInput {
  organizationId: string;
  type: OrganizationFileType;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface OrganizationUploadTarget {
  uploadUrl: string;
  key: string;
  expiresInSeconds: number;
  requiredHeaders: Record<string, string>;
}

export abstract class OrganizationFileStoragePort {
  abstract createUploadTarget(
    input: CreateOrganizationUploadInput,
  ): Promise<OrganizationUploadTarget>;
  abstract assertObjectExists(params: {
    organizationId: string;
    type: OrganizationFileType;
    key: string;
  }): Promise<void>;
  abstract createReadUrl(key: string): Promise<string>;
}
