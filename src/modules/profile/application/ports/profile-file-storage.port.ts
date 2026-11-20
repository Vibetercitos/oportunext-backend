import type { ProfileFileType } from '../../domain/profile.js';

export interface CreateProfileUploadInput {
  userId: string;
  type: ProfileFileType;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

/**
 * How the browser uploads the file straight to storage: `PUT` of the raw file
 * with `requiredHeaders` (presigned URL), or `POST` of a multipart form with
 * `fields` plus `file` (signed form). `key` is fixed by the backend beforehand.
 */
export interface ProfileUploadTarget {
  method: 'PUT' | 'POST';
  uploadUrl: string;
  key: string;
  expiresInSeconds: number;
  requiredHeaders: Record<string, string>;
  fields: Record<string, string>;
}

export abstract class ProfileFileStoragePort {
  abstract createUploadTarget(
    input: CreateProfileUploadInput,
  ): Promise<ProfileUploadTarget>;
  abstract assertObjectExists(params: {
    userId: string;
    type: ProfileFileType;
    key: string;
  }): Promise<void>;
  abstract createReadUrl(key: string): Promise<string>;
}
