import {
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import type { RefreshOpportunityEmbeddings } from '../../../application/use-cases/refresh-opportunity-embeddings.use-case.js';

/**
 * Job of the semantic search, inside the API process that already holds the
 * model (decision of add-busqueda-semantica): refreshes the vectors when the
 * app starts (backfill) and every `intervalMinutes`, never during a request.
 * Runs do not overlap; a failure is logged and retried on the next tick.
 */
export class EmbeddingRefreshScheduler
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(EmbeddingRefreshScheduler.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private running: Promise<void> | null = null;

  constructor(
    private readonly refresh: RefreshOpportunityEmbeddings,
    private readonly intervalMinutes: number,
  ) {}

  onApplicationBootstrap(): void {
    void this.tick();
    this.timer = setInterval(() => void this.tick(), this.intervalMinutes * 60_000);
    this.timer.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }

  /** One run; resolves when it ends. A run in progress is not repeated. */
  tick(): Promise<void> {
    this.running ??= this.refresh
      .execute()
      .then((report) => {
        if (report.embedded > 0) {
          this.logger.log(`Embedded ${report.embedded} opportunities (${report.unchanged} unchanged)`);
        }
      })
      .catch((error: unknown) => {
        this.logger.error(`Embedding refresh failed: ${String(error)}`);
      })
      .finally(() => {
        this.running = null;
      });
    return this.running;
  }
}
