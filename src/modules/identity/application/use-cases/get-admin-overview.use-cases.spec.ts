import { describe, expect, it } from 'vitest';
import { AdminOverviewPort } from '../ports/admin-overview.port.js';
import { GetAdminOrganizationOverview, GetAdminUserOverview } from './get-admin-overview.use-cases.js';

class FakeOverview extends AdminOverviewPort {
  async organization(id: string) {
    return id === 'found' ? { id, department: null, district: null, opportunityCount: 1, removedCount: 0, applicationCount: 2, opportunities: [] } : null;
  }

  async user(id: string) {
    return id === 'found' ? { id, displayName: 'Ana Torres', department: null, district: null, hasCv: false, hasProfile: true, applicationCount: 1, acceptedCount: 0, reportCount: 0, lastApplication: null } : null;
  }
}

describe('Admin overview use cases', () => {
  const overview = new FakeOverview();

  it('returns the organization summary and rejects unknown organizations', async () => {
    const useCase = new GetAdminOrganizationOverview(overview);
    await expect(useCase.execute('found')).resolves.toMatchObject({ opportunityCount: 1, applicationCount: 2 });
    await expect(useCase.execute('missing')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('returns the user summary and rejects unknown users', async () => {
    const useCase = new GetAdminUserOverview(overview);
    await expect(useCase.execute('found')).resolves.toMatchObject({ displayName: 'Ana Torres', applicationCount: 1 });
    await expect(useCase.execute('missing')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
