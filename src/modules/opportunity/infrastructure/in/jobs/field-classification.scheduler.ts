import {
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import type { ClassifyOpportunityFields } from '../../../application/use-cases/classify-opportunity-fields.use-case.js';

/**
 * Job of the academic-field classifier inside the API (add-clasificacion-areas,
 * D6): classifies when the app starts (backfill) and every `intervalMinutes`,
 * never during a request. Runs do not overlap; a failure is logged and
 * retried on the next tick. Same pattern as EmbeddingRefreshScheduler.
 */
export class FieldClassificationScheduler
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(FieldClassificationScheduler.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private running: Promise<void> | null = null;

  constructor(
    private readonly classify: ClassifyOpportunityFields,
    private readonly intervalMinutes: number,
  ) {}

  onApplicationBootstrap(): void {
    void this.tick();
    this.timer = setInterval(
      () => void this.tick(),
      this.intervalMinutes * 60_000,
    );
    this.timer.unref();
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }

  /** One run; resolves when it ends. A run in progress is not repeated. */
  tick(): Promise<void> {
    this.running ??= this.classify
      .execute()
      .then((report) => {
        if (report.classified > 0) {
          this.logger.log(
            `Classified ${report.classified} opportunities (${report.unclassified} without a field, ${report.unchanged} unchanged)`,
          );
        }
      })
      .catch((error: unknown) => {
        this.logger.error(`Field classification failed: ${String(error)}`);
      })
      .finally(() => {
        this.running = null;
      });
    return this.running;
  }
}
