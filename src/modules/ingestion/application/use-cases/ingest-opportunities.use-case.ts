import type {
  ExternalOpportunityCatalogPort,
  IngestionResult,
} from '../../../opportunity/application/ports/external-opportunity-catalog.port.js';
import type { Clock } from '../../../../shared/application/clock.port.js';
import type { OpportunitySource } from '../ports/opportunity-source.port.js';

export type SourceReport =
  | ({ source: string; status: 'synced'; fetched: number } & IngestionResult)
  | { source: string; status: 'skipped' | 'failed'; reason: string };

/**
 * Runs every source and syncs what it publishes today. A source that fails or
 * returns nothing is skipped, so a broken page never retires its catalog.
 */
export class IngestOpportunities {
  constructor(
    private readonly sources: OpportunitySource[],
    private readonly catalog: ExternalOpportunityCatalogPort,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<SourceReport[]> {
    const reports: SourceReport[] = [];
    for (const source of this.sources) {
      try {
        const items = dedupe(await source.fetch());
        if (items.length === 0) {
          reports.push({ source: source.key, status: 'skipped', reason: 'La fuente no devolvió oportunidades' });
          continue;
        }
        const result = await this.catalog.sync(source.key, items, this.clock.now());
        reports.push({ source: source.key, status: 'synced', fetched: items.length, ...result });
      } catch (error) {
        reports.push({ source: source.key, status: 'failed', reason: error instanceof Error ? error.message : String(error) });
      }
    }
    return reports;
  }
}

function dedupe<T extends { sourceKey: string }>(items: T[]): T[] {
  return [...new Map(items.map((item) => [item.sourceKey, item])).values()];
}
