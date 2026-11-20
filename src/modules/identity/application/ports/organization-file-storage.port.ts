export type OrganizationFileType = 'logo' | 'gallery';

export interface CreateOrganizationUploadInput {
  organizationId: string;
  type: OrganizationFileType;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

/** Same upload contract as `ProfileUploadTarget`: `PUT` of the file or `POST` of a signed form. */
export interface OrganizationUploadTarget {
  method: 'PUT' | 'POST';
  uploadUrl: string;
  key: string;
  expiresInSeconds: number;
  requiredHeaders: Record<string, string>;
  fields: Record<string, string>;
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
