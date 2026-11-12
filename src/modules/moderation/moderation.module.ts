import { Module } from '@nestjs/common';
import { OpportunityModule } from '../opportunity/opportunity.module.js';
import { OpportunityRemovalPort as PublicOpportunityRemovalPort } from '../opportunity/application/ports/opportunity.port.js';
import { OpportunityRemovalPort } from './application/ports/opportunity-removal.port.js';
import { RemoveOpportunityDirectly } from './application/use-cases/remove-opportunity-directly.use-case.js';
import { AdminModerationController } from './infrastructure/in/http/admin-moderation.controller.js';
import { OpportunityModuleAdapter } from './infrastructure/out/adapters/opportunity-module.adapter.js';

/** Moderación (ADR-016). For now only the admin's direct removal (F14). */
@Module({
  imports: [OpportunityModule],
  controllers: [AdminModerationController],
  providers: [
    {
      provide: OpportunityRemovalPort,
      useFactory: (opportunities: PublicOpportunityRemovalPort) =>
        new OpportunityModuleAdapter(opportunities),
      inject: [PublicOpportunityRemovalPort],
    },
    {
      provide: RemoveOpportunityDirectly,
      useFactory: (removals: OpportunityRemovalPort) =>
        new RemoveOpportunityDirectly(removals),
      inject: [OpportunityRemovalPort],
    },
  ],
})
export class ModerationModule {}
