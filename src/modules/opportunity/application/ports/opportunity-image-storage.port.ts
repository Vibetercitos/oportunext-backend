import type { ImageKind } from '../../domain/opportunity.js';

/** What the browser needs to upload a file straight to the storage provider. */
export interface SignedUpload {
  uploadUrl: string;
  fields: Record<string, string>;
}

export interface UploadedImage {
  publicId: string;
  /** Lowercase extension, e.g. `jpg`. */
  format: string;
  bytes: number;
}

/**
 * Public images of an opportunity (ADR-017). The browser uploads directly
 * with a signature; the API only keeps the identifier of each file.
 */
export abstract class OpportunityImageStoragePort {
  abstract signUpload(params: {
    opportunityId: string;
    kind: ImageKind;
  }): Promise<SignedUpload>;

  /** Null when the file does not exist or is outside the opportunity's folder. */
  abstract findUpload(params: {
    opportunityId: string;
    publicId: string;
  }): Promise<UploadedImage | null>;

  abstract url(publicId: string): string;

  abstract delete(publicId: string): Promise<void>;
}
