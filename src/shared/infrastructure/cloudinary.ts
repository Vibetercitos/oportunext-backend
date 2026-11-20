import type { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import type { Env } from '../config/env.js';

export interface CloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

/** The SDK calls the Cloudinary adapters use; replaceable in tests. */
export type CloudinaryClient = Pick<
  typeof cloudinary,
  'api' | 'uploader' | 'url' | 'utils'
>;

export const defaultCloudinaryClient: CloudinaryClient = cloudinary;

/** Null when any credential is missing: the adapters then answer 503. */
export function cloudinaryCredentialsFrom(
  config: ConfigService<Env, true>,
): CloudinaryCredentials | null {
  const cloudName = config.get('CLOUDINARY_CLOUD_NAME', { infer: true });
  const apiKey = config.get('CLOUDINARY_API_KEY', { infer: true });
  const apiSecret = config.get('CLOUDINARY_API_SECRET', { infer: true });
  return cloudName && apiKey && apiSecret
    ? { cloudName, apiKey, apiSecret }
    : null;
}

/** Cloudinary's signature: SHA-1 of the sorted `key=value` pairs plus the secret. */
export function signRequest(
  params: Record<string, string>,
  apiSecret: string,
): string {
  return cloudinary.utils.api_sign_request(params, apiSecret);
}

export function httpCodeOf(error: unknown): number | undefined {
  const candidate = error as {
    http_code?: number;
    error?: { http_code?: number };
  };
  return candidate?.error?.http_code ?? candidate?.http_code;
}

/** Credentials as per-call options, so the SDK never relies on global config. */
export function authOptions(credentials: CloudinaryCredentials) {
  return {
    cloud_name: credentials.cloudName,
    api_key: credentials.apiKey,
    api_secret: credentials.apiSecret,
  };
}
