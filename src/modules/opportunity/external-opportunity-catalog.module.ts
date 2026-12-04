import { Module } from '@nestjs/common';
import { getDataSourceToken } from '@nestjs/typeorm';
import type { DataSource } from 'typeorm';
import { ExternalOpportunityCatalogPort } from './application/ports/external-opportunity-catalog.port.js';
import { TypeOrmExternalOpportunityCatalog } from './infrastructure/out/persistence/typeorm-external-opportunity-catalog.js';

/**
 * Public write port of `opportunity` for the ingestion of external
 * opportunities (ADR-023). Ingestion never writes the table itself.
 */
@Module({
  providers: [
    {
      provide: ExternalOpportunityCatalogPort,
      useFactory: (dataSource: DataSource) => new TypeOrmExternalOpportunityCatalog(dataSource),
      inject: [getDataSourceToken()],
    },
  ],
  exports: [ExternalOpportunityCatalogPort],
})
export class ExternalOpportunityCatalogModule {
  /** Same adapter for scripts that run without Nest, like the daily ingestion cron. */
  static standalone(dataSource: DataSource): ExternalOpportunityCatalogPort {
    return new TypeOrmExternalOpportunityCatalog(dataSource);
  }
}
