import type { Actor } from '../../../../shared/domain/actor.js';
import { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import { AuditLogPort, type AuditEventInput } from '../../../audit/application/ports/audit-log.port.js';
import { OpportunityRemovalPort, type RemovalOrigin } from '../ports/opportunity-removal.port.js';
import { RemoveOpportunityDirectly } from './remove-opportunity-directly.use-case.js';

class FakeRemovals extends OpportunityRemovalPort {
  calls: { opportunityId: string; reason: string; origin: RemovalOrigin; actorId: string }[] = [];

  async remove(
    opportunityId: string,
    params: { reason: string; origin: RemovalOrigin; actorId: string },
  ) {
    this.calls.push({ opportunityId, ...params });
  }
}

const admin: Actor = { userId: 'admin-1', role: 'admin', orgId: null };

class FakeAudit extends AuditLogPort {
  events: AuditEventInput[] = [];
  async record(input: AuditEventInput) { this.events.push(input); return { ...input, id: crypto.randomUUID(), occurredAt: new Date(), metadata: input.metadata ?? {} }; }
  async listForUser(_userId: string, page: number, pageSize: number) { return { items: [], total: 0, page, pageSize }; }
}

class FakeTransactions extends TransactionManager {
  calls = 0;
  async run<T>(work: () => Promise<T>): Promise<T> { this.calls++; return work(); }
}

describe('RemoveOpportunityDirectly', () => {
  it('Baja directa: da de baja con origen administrador y el motivo dado', async () => {
    const removals = new FakeRemovals();
    const audit = new FakeAudit();
    const transactions = new FakeTransactions();
    await new RemoveOpportunityDirectly(removals, audit, transactions).execute(admin, 'opp-1', 'Pide dinero a los voluntarios');

    expect(removals.calls).toEqual([
      { opportunityId: 'opp-1', reason: 'Pide dinero a los voluntarios', origin: 'admin', actorId: 'admin-1' },
    ]);
    expect(transactions.calls).toBe(1);
    expect(audit.events).toEqual([expect.objectContaining({
      actorId: 'admin-1', action: 'opportunity.removed',
      resourceId: 'opp-1', outcome: 'allowed',
    })]);
  });
});
