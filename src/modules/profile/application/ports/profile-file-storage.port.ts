import type { ProfileFileType } from '../../domain/profile.js';

export interface CreateProfileUploadInput {
  userId: string;
  type: ProfileFileType;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface ProfileUploadTarget {
  uploadUrl: string;
  key: string;
  expiresInSeconds: number;
  requiredHeaders: Record<string, string>;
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
