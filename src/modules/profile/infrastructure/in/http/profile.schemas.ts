import { z } from 'zod';
import {
  AVAILABILITY_OPTIONS,
  DOCUMENT_TYPES,
  PROFILE_IMAGE_TYPES,
  SKILL_SOURCES,
} from '../../../domain/profile.js';

export const skillSchema = z.object({
  label: z.string().trim().min(2).max(60),
  source: z.enum(SKILL_SOURCES),
});

/**
 * Names are optional: they belong to the account (PATCH /auth/me). If they
 * come, both must come, and they rename the account.
 */
export const saveProfileSchema = z.object({
  firstName: z.string().trim().min(2).max(80).optional(),
  lastName: z.string().trim().min(2).max(80).optional(),
  documentType: z.enum(DOCUMENT_TYPES),
  documentNumber: z.string().trim().min(4).max(20),
  birthDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  department: z.string().trim().min(2).max(80).nullable().optional(),
  province: z.string().trim().min(2).max(80).nullable().optional(),
  district: z.string().trim().min(2).max(80).nullable().optional(),
  skills: z.array(skillSchema).max(25).optional(),
  // Codes of the catalog of causes (or the legacy Spanish ones); the domain translates them.
  interests: z.array(z.string().trim().min(2).max(60)).max(12).optional(),
  experience: z.string().trim().max(2000).nullable().optional(),
  bio: z.string().trim().max(500).nullable().optional(),
  availability: z.enum(AVAILABILITY_OPTIONS).nullable().optional(),
}).refine((body) => (body.firstName === undefined) === (body.lastName === undefined), {
  message: 'Send both firstName and lastName, or neither',
  path: ['lastName'],
});
export type SaveProfileBody = z.infer<typeof saveProfileSchema>;

export const uploadRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().positive(),
});
export type UploadRequestBody = z.infer<typeof uploadRequestSchema>;

export const imageUploadRequestSchema = uploadRequestSchema.extend({
  type: z.enum(PROFILE_IMAGE_TYPES),
});
export type ImageUploadRequestBody = z.infer<typeof imageUploadRequestSchema>;

export const confirmFileSchema = z.object({
  key: z.string().trim().min(1).max(500),
});
export type ConfirmFileBody = z.infer<typeof confirmFileSchema>;

export const confirmImageSchema = confirmFileSchema.extend({
  type: z.enum(PROFILE_IMAGE_TYPES),
});
export type ConfirmImageBody = z.infer<typeof confirmImageSchema>;
