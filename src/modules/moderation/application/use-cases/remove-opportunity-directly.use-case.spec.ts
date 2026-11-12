import type { Actor } from '../../../../shared/domain/actor.js';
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

describe('RemoveOpportunityDirectly', () => {
  it('Baja directa: da de baja con origen administrador y el motivo dado', async () => {
    const removals = new FakeRemovals();
    await new RemoveOpportunityDirectly(removals).execute(admin, 'opp-1', 'Pide dinero a los voluntarios');

    expect(removals.calls).toEqual([
      { opportunityId: 'opp-1', reason: 'Pide dinero a los voluntarios', origin: 'admin', actorId: 'admin-1' },
    ]);
  });
});
