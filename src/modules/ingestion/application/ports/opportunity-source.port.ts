import type { ExternalOpportunityInput } from '../../../opportunity/application/ports/external-opportunity-catalog.port.js';

/** One official source of opportunities (ADR-023), normalized to the catalog model. */
export abstract class OpportunitySource {
  /** Stable name stored in `opportunities.source`. */
  abstract readonly key: string;
  abstract fetch(): Promise<ExternalOpportunityInput[]>;
}

/** Polite HTTP access: identifies oXtunity, respects robots.txt and spaces requests per host. */
export abstract class PageFetcher {
  abstract text(url: string): Promise<string>;
}
