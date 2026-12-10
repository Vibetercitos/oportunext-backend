import { OPPORTUNITY_TYPES } from '../../../domain/opportunity-kind.js';
import { OPPORTUNITY_FIELDS } from '../../../domain/opportunity-field.js';
import { z } from 'zod';
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from '../../../../../shared/application/pagination.js';
import {
  IMAGE_KINDS,
  OPPORTUNITY_CATEGORIES,
  OPPORTUNITY_MODALITIES,
  OPPORTUNITY_STATUSES,
  TIME_SLOTS,
} from '../../../domain/opportunity.js';

/**
 * Request schemas of the API contract (design.md, "Contrato de la API").
 * They check shape and size; limits, lists and publication rules live in the
 * domain, which answers with the same VALIDATION_ERROR format.
 */

const text = (max: number) => z.string().max(max).nullable().optional();

const locationSchema = z
  .object({
    districtCode: text(10),
    address: text(1000),
    lat: z.number().finite().nullable().optional(),
    lng: z.number().finite().nullable().optional(),
  })
  .nullable()
  .optional();

const editableFields = {
  title: z.string().max(1000).optional(),
  description: text(20000),
  requirements: text(10000),
  category: text(50),
  skills: z.array(z.string().max(200)).max(100).optional(),
  modality: text(50),
  schedule: text(1000),
  timeSlots: z.array(z.string().max(50)).max(10).optional(),
  startDate: text(20),
  endDate: text(20),
  slots: z.number().nullable().optional(),
  location: locationSchema,
};

export const updateOpportunitySchema = z.object(editableFields);
export type OpportunityBody = z.infer<typeof updateOpportunitySchema>;

export const createOpportunitySchema = z.object({
  ...editableFields,
  title: z.string().max(1000),
});

export const opportunityIdSchema = z.uuid();

export const listOpportunitiesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE),
  status: z.enum(OPPORTUNITY_STATUSES).optional(),
});
export type ListOpportunitiesQuery = z.infer<
  typeof listOpportunitiesQuerySchema
>;

export const geocodeSchema = z.object({
  address: z.string().trim().min(1).max(200),
  districtCode: z.string().regex(/^\d{6}$/),
});
export type GeocodeBody = z.infer<typeof geocodeSchema>;

export const uploadSignatureSchema = z.object({ kind: z.enum(IMAGE_KINDS) });
export type UploadSignatureBody = z.infer<typeof uploadSignatureSchema>;

export const confirmImageSchema = z.object({
  kind: z.enum(IMAGE_KINDS),
  publicId: z.string().min(1).max(255),
});
export type ConfirmImageBody = z.infer<typeof confirmImageSchema>;

/** `a,b,c` → only values of the list. */
const listOf = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .string()
    .max(200)
    .transform((value) => value.split(',').filter(Boolean))
    .pipe(z.array(z.enum(values)).max(values.length))
    .optional();

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const referenceQuerySchema = z.object({
  near: z.enum(['here', 'profile']).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
});
export type ReferenceQueryParams = z.infer<typeof referenceQuerySchema>;

export const searchQuerySchema = referenceQuerySchema.extend({
  q: z.string().max(100).optional(),
  category: listOf(OPPORTUNITY_CATEGORIES),
  modality: listOf(OPPORTUNITY_MODALITIES),
  type: listOf(OPPORTUNITY_TYPES),
  /** Academic fields (add-clasificacion-areas); an unknown one answers 400. */
  field: listOf(OPPORTUNITY_FIELDS),
  timeSlot: listOf(TIME_SLOTS),
  from: date.optional(),
  to: date.optional(),
  deadlineFrom: date.optional(),
  deadlineTo: date.optional(),
  department: z
    .string()
    .regex(/^\d{2}$/)
    .optional(),
  province: z
    .string()
    .regex(/^\d{4}$/)
    .optional(),
  district: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
  includeRemote: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  radiusKm: z.coerce.number().int().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_PAGE_SIZE)
    .default(DEFAULT_PAGE_SIZE),
});
export type SearchQueryParams = z.infer<typeof searchQuerySchema>;

/** Administrator's review queue of the academic fields. */
export const fieldReviewQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});
export type FieldReviewQuery = z.infer<typeof fieldReviewQuerySchema>;

/** The domain checks the guide's rules (at most 2, `any_field` alone). */
export const fieldCorrectionSchema = z.object({
  fields: z.array(z.enum(OPPORTUNITY_FIELDS)).max(OPPORTUNITY_FIELDS.length),
});
export type FieldCorrectionBody = z.infer<typeof fieldCorrectionSchema>;
