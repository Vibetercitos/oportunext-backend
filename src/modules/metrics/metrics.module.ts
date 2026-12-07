import { Module, type OnModuleDestroy, type OnModuleInit, Injectable, Logger } from '@nestjs/common';
import { MetricsPort } from './application/metrics.port.js';
import { GetMetricsReport, RecordOpportunityView, RecordOutboundClick } from './application/metrics.use-cases.js';
import { MetricsEventController, MetricsReportController } from './infrastructure/in/http/metrics.controller.js';
import { TypeOrmMetricsRepository } from './infrastructure/out/typeorm-metrics.repository.js';

@Injectable()
class MetricsRetention implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | undefined;
  private pending: Promise<void> | undefined;
  private readonly logger = new Logger(MetricsRetention.name);
  constructor(private readonly metrics: MetricsPort) {}
  onModuleInit(): void {
    const purge = () => {
      if (this.pending) return;
      const pending = this.metrics.purgeOldEvents()
        .catch((error: unknown) => this.logger.error('Metrics retention failed', error))
        .finally(() => { if (this.pending === pending) this.pending = undefined; });
      this.pending = pending;
    };
    purge();
    this.timer = setInterval(purge, 24 * 60 * 60 * 1000);
    this.timer.unref();
  }
  async onModuleDestroy(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.pending;
  }
}

@Module({
  controllers: [MetricsEventController, MetricsReportController],
  providers: [
    { provide: MetricsPort, useClass: TypeOrmMetricsRepository },
    { provide: RecordOpportunityView, useFactory: (port: MetricsPort) => new RecordOpportunityView(port), inject: [MetricsPort] },
    { provide: RecordOutboundClick, useFactory: (port: MetricsPort) => new RecordOutboundClick(port), inject: [MetricsPort] },
    { provide: GetMetricsReport, useFactory: (port: MetricsPort) => new GetMetricsReport(port), inject: [MetricsPort] },
    MetricsRetention,
  ],
})
export class MetricsModule {}
