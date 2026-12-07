import { describe, expect, it, vi } from 'vitest';
import type { MetricsReport } from './metrics.port.js';
import { MetricsPort } from './metrics.port.js';
import { GetMetricsReport, validateMetricsRange } from './metrics.use-cases.js';

class FakeMetrics extends MetricsPort {
  report = vi.fn(async (range: { from: string; to: string }, _organizationId: string, _opportunityId: string | null) => ({ ...range }) as MetricsReport);
  opportunityBelongsToOrganization = vi.fn(async (id: string, orgId: string) => id === 'own' && orgId === 'org1');
  async recordView() {}
  async recordOutboundClick() {}
  async purgeOldEvents() {}
}

const today = new Date('2026-12-08T04:30:00Z'); // December 7 in Lima.

describe('metrics range and scope', () => {
  it('accepts 90 Lima calendar days and rejects a future day, 91 days and dates beyond retention', () => {
    expect(() => validateMetricsRange({ from: '2026-09-09', to: '2026-12-07' }, today)).not.toThrow();
    expect(() => validateMetricsRange({ from: '2026-09-08', to: '2026-12-07' }, today)).toThrow();
    expect(() => validateMetricsRange({ from: '2026-12-08', to: '2026-12-08' }, today)).toThrow();
    expect(() => validateMetricsRange({ from: '2025-12-06', to: '2025-12-06' }, today)).toThrow();
  });

  it('limits managers to their own organization and its opportunities', async () => {
    const metrics = new FakeMetrics();
    const useCase = new GetMetricsReport(metrics);
    const range = { from: '2026-12-01', to: '2026-12-07' };
    vi.useFakeTimers();
    vi.setSystemTime(today);
    try {
      await useCase.forManager({ userId: 'manager1', role: 'manager', orgId: 'org1' }, range);
      expect(metrics.report).toHaveBeenLastCalledWith(range, 'org1', null);
      await expect(useCase.forManager({ userId: 'vol1', role: 'volunteer', orgId: null }, range)).rejects.toThrow();
      await expect(useCase.forManager({ userId: 'admin1', role: 'admin', orgId: null }, range)).rejects.toThrow();
      await useCase.forManager({ userId: 'manager1', role: 'manager', orgId: 'org1' }, range, 'own');
      expect(metrics.report).toHaveBeenLastCalledWith(range, 'org1', 'own');
      await expect(useCase.forManager({ userId: 'manager1', role: 'manager', orgId: 'org1' }, range, 'other')).rejects.toThrow();
    } finally {
      vi.useRealTimers();
    }
  });
});
