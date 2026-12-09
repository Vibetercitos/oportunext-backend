import dataSource from '../../../../database/data-source.js';
import { SystemClock } from '../../../../shared/infrastructure/system-clock.js';
import { ExternalOpportunityCatalogModule } from '../../../opportunity/external-opportunity-catalog.module.js';
import { IngestOpportunities } from '../../application/use-cases/ingest-opportunities.use-case.js';
import { PolitePageFetcher } from '../out/http/polite-page-fetcher.js';
import { DaadSource } from '../out/sources/daad.source.js';
import { ErasmusMundusSource } from '../out/sources/erasmus-mundus.source.js';
import { FundacionCarolinaSource } from '../out/sources/fundacion-carolina.source.js';
import { ProcienciaSource } from '../out/sources/prociencia.source.js';
import { PronabecSource } from '../out/sources/pronabec.source.js';

/**
 * Daily ingestion of official sources (ADR-023), run by a Railway cron job:
 * syncs every source, prints a report and exits. Exits with 1 if every source failed.
 */
async function main(): Promise<void> {
  await dataSource.initialize();
  try {
    const pages = new PolitePageFetcher();
    const ingest = new IngestOpportunities(
      [
        new DaadSource(pages),
        new ErasmusMundusSource(pages),
        new PronabecSource(pages),
        new FundacionCarolinaSource(pages),
        new ProcienciaSource(pages),
      ],
      ExternalOpportunityCatalogModule.standalone(dataSource),
      new SystemClock(),
    );
    const reports = await ingest.execute();
    for (const report of reports) console.log(JSON.stringify({ event: 'ingestion', ...report }));
    if (reports.every((report) => report.status !== 'synced')) process.exitCode = 1;
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
