import { z } from 'zod';
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from '../../../../../shared/application/pagination.js';
import { ACCOUNT_ACTION_TYPES } from '../../../domain/account-action-token.js';

/**
 * Request schemas of the API contract (design.md, "Contrato de la API").
 * They check shape and size; business rules such as the password policy or
 * the email format live in the domain.
 */

const email = z.string().max(254);
// Generous upper bound so a huge body never reaches bcrypt; the policy (72
// bytes) is checked by the domain.
const password = z.string().max(1024);
const opaqueToken = z.string().min(1).max(200);
// Shape only: the length rule (2..80 after trimming) lives in PersonName.
const personName = z.string().max(200);

export const registerSchema = z.object({
  firstName: personName,
  lastName: personName,
  email,
  password,
  consentAccepted: z.boolean(),
  consentVersion: z.string().min(1).max(20),
});

export const renameAccountSchema = z.object({
  firstName: personName,
  lastName: personName,
});
export type RenameAccountBody = z.infer<typeof renameAccountSchema>;

export const loginSchema = z.object({ email, password });

export const refreshTokenSchema = z.object({ refreshToken: opaqueToken });

/**
 * Refresh and logout in cookie mode: the browser sends no body at all (the
 * token travels in the HttpOnly cookie), so a missing body counts as `{}`.
 */
export const optionalRefreshTokenSchema = refreshTokenSchema.partial().default({});

export const verifyLinkSchema = z.object({
  token: opaqueToken,
  type: z.enum(ACCOUNT_ACTION_TYPES),
});

export const passwordFromLinkSchema = z.object({
  token: opaqueToken,
  password,
});

export const forgotPasswordSchema = z.object({ email });

const pageQuery = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE),
};

export const listUsersQuerySchema = z.object({
  ...pageQuery,
  role: z.enum(['volunteer', 'manager']).optional(),
});

export const listOrganizationsQuerySchema = z.object(pageQuery);

export const statusSchema = z.object({ isActive: z.boolean() });

export const createOrganizationSchema = z.object({
  name: z.string().max(150),
  managerEmail: email,
  managerFirstName: personName,
  managerLastName: personName,
});

export const idSchema = z.uuid();

export const organizationProfileSchema = z.object({
  description: z.string().trim().max(1000).nullable().optional(),
  // Codes of the catalog of causes; the domain validates them and the limit of 3.
  causes: z.array(z.string().trim().min(2).max(60)).max(10).optional(),
  /** Previous format: one value, used when `causes` does not come. */
  category: z.string().trim().min(2).max(60).nullable().optional(),
  department: z.string().trim().min(1).max(80).nullable().optional(),
  province: z.string().trim().min(1).max(80).nullable().optional(),
  district: z.string().trim().min(1).max(80).nullable().optional(),
  socialLinks: z.array(z.string().trim().min(1).max(300)).max(10).optional(),
});
export type OrganizationProfileBody = z.infer<typeof organizationProfileSchema>;

export const organizationUploadRequestSchema = z.object({
  type: z.enum(['logo', 'gallery']),
  fileName: z.string().trim().min(1).max(255),
  contentType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().positive(),
});
export type OrganizationUploadRequestBody = z.infer<
  typeof organizationUploadRequestSchema
>;

export const confirmOrganizationFileSchema = z.object({
  key: z.string().trim().min(1).max(500),
});
export type ConfirmOrganizationFileBody = z.infer<
  typeof confirmOrganizationFileSchema
>;

export type RegisterBody = z.infer<typeof registerSchema>;
export type LoginBody = z.infer<typeof loginSchema>;
export type RefreshTokenBody = z.infer<typeof refreshTokenSchema>;
export type VerifyLinkBody = z.infer<typeof verifyLinkSchema>;
export type PasswordFromLinkBody = z.infer<typeof passwordFromLinkSchema>;
export type ForgotPasswordBody = z.infer<typeof forgotPasswordSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type ListOrganizationsQuery = z.infer<
  typeof listOrganizationsQuerySchema
>;
export type StatusBody = z.infer<typeof statusSchema>;
export type CreateOrganizationBody = z.infer<typeof createOrganizationSchema>;
