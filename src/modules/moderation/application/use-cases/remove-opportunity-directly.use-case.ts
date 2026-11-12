import type { Actor } from '../../../../shared/domain/actor.js';
import type { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import type { AuditLogPort } from '../../../audit/application/ports/audit-log.port.js';
import { OpportunityRemovalPort } from '../ports/opportunity-removal.port.js';

/**
 * "Baja directa": the admin removes a published opportunity without a report.
 * The removal is recorded with origin `admin`, so the manager sees the reason
 * and that it was not the outcome of a report.
 */
export class RemoveOpportunityDirectly {
  constructor(
    private readonly opportunities: OpportunityRemovalPort,
    private readonly audit: AuditLogPort,
    private readonly transactions: TransactionManager,
  ) {}

  execute(actor: Actor, opportunityId: string, reason: string): Promise<void> {
    return this.transactions.run(async () => {
      await this.opportunities.remove(opportunityId, {
        reason,
        origin: 'admin',
        actorId: actor.userId,
      });
      await this.audit.record({
        actorId: actor.userId, actorRole: actor.role,
        action: 'opportunity.removed', resourceType: 'opportunity',
        resourceId: opportunityId, outcome: 'allowed',
        metadata: { reason, opportunityId },
      });
    });
  }
}
