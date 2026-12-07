import { z } from 'zod';
import { APPLICATION_SOURCES } from '../../../domain/application.js';

export const applicationIdSchema = z.uuid();
export const applySchema = z.object({
  source: z.enum(APPLICATION_SOURCES).optional(),
  recommendationId: z.uuid().optional(),
}).default({});
export type ApplyBody = z.infer<typeof applySchema>;
export const applicationListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  filter: z.enum(['all', 'active', 'resolved']).default('all'),
});
export type ApplicationListQuery = z.infer<typeof applicationListQuerySchema>;
export const changeStatusSchema = z.object({ status: z.enum(['in_review', 'accepted', 'rejected']) });
export type ChangeStatusBody = z.infer<typeof changeStatusSchema>;
