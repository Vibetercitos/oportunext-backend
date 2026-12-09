import type {
  ExternalOpportunityCatalogPort,
  ExternalOpportunityInput,
} from '../../../opportunity/application/ports/external-opportunity-catalog.port.js';
import type { Clock } from '../../../../shared/application/clock.port.js';
import { OpportunitySource } from '../ports/opportunity-source.port.js';
import { IngestOpportunities } from './ingest-opportunities.use-case.js';

const item = (sourceKey: string): ExternalOpportunityInput => ({
  sourceKey,
  type: 'scholarship',
  title: `Beca ${sourceKey}`,
  institutionName: 'Institución',
  officialUrl: `https://example.org/${sourceKey}`,
  summary: 'Resumen',
  requirements: null,
  deadline: null,
  deadlineEstimated: false,
  funding: 'full',
  destinationCountry: null,
  studyLevels: [],
  eligibility: null,
  remote: false,
});

class FakeSource extends OpportunitySource {
  constructor(
    readonly key: string,
    private readonly result: () => Promise<ExternalOpportunityInput[]>,
  ) {
    super();
  }
  fetch() {
    return this.result();
  }
}

describe('IngestOpportunities', () => {
  const now = new Date('2026-12-04T05:00:00Z');
  const clock: Clock = { now: () => now };

  it('syncs each source with its unique items', async () => {
    const sync = vi.fn().mockResolvedValue({ created: 1, updated: 0, retired: 0 });
    const ingest = new IngestOpportunities(
      [new FakeSource('daad', async () => [item('a'), item('a')])],
      { sync } as unknown as ExternalOpportunityCatalogPort,
      clock,
    );
    await expect(ingest.execute()).resolves.toEqual([
      { source: 'daad', status: 'synced', fetched: 1, created: 1, updated: 0, retired: 0 },
    ]);
    expect(sync).toHaveBeenCalledWith('daad', [item('a')], now);
  });

  it('never syncs a source that failed or came back empty, so its catalog is not retired', async () => {
    const sync = vi.fn().mockResolvedValue({ created: 1, updated: 0, retired: 0 });
    const ingest = new IngestOpportunities(
      [
        new FakeSource('broken', () => Promise.reject(new Error('503'))),
        new FakeSource('empty', async () => []),
        new FakeSource('ok', async () => [item('b')]),
      ],
      { sync } as unknown as ExternalOpportunityCatalogPort,
      clock,
    );
    const reports = await ingest.execute();
    expect(reports.map((report) => report.status)).toEqual(['failed', 'skipped', 'synced']);
    expect(sync).toHaveBeenCalledTimes(1);
  });
});
