import { z } from 'zod';

export const ChangeStatusSchema = z.object({
  status: z.enum(['in_review', 'accepted', 'rejected']),
});

export type ChangeStatusDto = z.infer<typeof ChangeStatusSchema>;
