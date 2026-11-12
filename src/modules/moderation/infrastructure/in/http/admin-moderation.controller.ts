import { Body, Controller, HttpCode, HttpStatus, Param, Patch } from '@nestjs/common';
import { z } from 'zod';
import type { Actor } from '../../../../../shared/domain/actor.js';
import { CurrentActor, Roles } from '../../../../../shared/security/decorators.js';
import { RemoveOpportunityDirectly } from '../../../application/use-cases/remove-opportunity-directly.use-case.js';

const idSchema = z.uuid();
const removalSchema = z.object({ reason: z.string().trim().min(1).max(500) });
type RemovalBody = z.infer<typeof removalSchema>;

@Roles('admin')
@Controller('admin/opportunities')
export class AdminModerationController {
  constructor(private readonly removeOpportunityDirectly: RemoveOpportunityDirectly) {}

  /** Baja directa: no report needed; the manager sees the reason. */
  @Patch(':id/removal')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @CurrentActor() actor: Actor,
    @Param('id', { schema: idSchema }) id: string,
    @Body({ schema: removalSchema }) body: RemovalBody,
  ): Promise<void> {
    return this.removeOpportunityDirectly.execute(actor, id, body.reason);
  }
}
