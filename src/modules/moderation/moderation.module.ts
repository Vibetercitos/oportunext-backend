import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Clock } from '../../shared/application/clock.port.js';
import { TransactionManager } from '../../shared/application/transaction-manager.port.js';
import { AuditModule } from '../audit/audit.module.js';
import { AuditLogPort } from '../audit/application/ports/audit-log.port.js';
import { OpportunityModule } from '../opportunity/opportunity.module.js';
import { OpportunityRemovalPort as PublicOpportunityRemovalPort } from '../opportunity/application/ports/opportunity.port.js';
import { OpportunityPort } from '../opportunity/application/ports/opportunity.port.js';
import { OpportunityRemovalPort } from './application/ports/opportunity-removal.port.js';
import { ReportRepositoryPort } from './application/ports/report.repository.port.js';
import { RemoveOpportunityDirectly } from './application/use-cases/remove-opportunity-directly.use-case.js';
import { CreateReport, ListPendingReports, ResolveReport } from './application/use-cases/report.use-cases.js';
import { AdminModerationController } from './infrastructure/in/http/admin-moderation.controller.js';
import { AdminReportsController, VolunteerReportsController } from './infrastructure/in/http/reports.controller.js';
import { OpportunityModuleAdapter } from './infrastructure/out/adapters/opportunity-module.adapter.js';
import { ReportOrmEntity } from './infrastructure/out/persistence/report.orm.entity.js';
import { TypeOrmReportRepository } from './infrastructure/out/persistence/typeorm-report.repository.js';

/** Moderación (ADR-016). */
@Module({
  imports: [OpportunityModule, AuditModule, TypeOrmModule.forFeature([ReportOrmEntity])],
  controllers: [AdminModerationController, VolunteerReportsController, AdminReportsController],
  providers: [
    { provide: ReportRepositoryPort, useClass: TypeOrmReportRepository },
    {
      provide: OpportunityRemovalPort,
      useFactory: (opportunities: PublicOpportunityRemovalPort) =>
        new OpportunityModuleAdapter(opportunities),
      inject: [PublicOpportunityRemovalPort],
    },
    {
      provide: RemoveOpportunityDirectly,
      useFactory: (removals: OpportunityRemovalPort, audit: AuditLogPort, transactions: TransactionManager) =>
        new RemoveOpportunityDirectly(removals, audit, transactions),
      inject: [OpportunityRemovalPort, AuditLogPort, TransactionManager],
    },
    {
      provide: CreateReport,
      useFactory: (reports: ReportRepositoryPort, opportunities: OpportunityPort, clock: Clock) => new CreateReport(reports, opportunities, clock),
      inject: [ReportRepositoryPort, OpportunityPort, Clock],
    },
    {
      provide: ListPendingReports,
      useFactory: (reports: ReportRepositoryPort, opportunities: OpportunityPort) => new ListPendingReports(reports, opportunities),
      inject: [ReportRepositoryPort, OpportunityPort],
    },
    {
      provide: ResolveReport,
      useFactory: (reports: ReportRepositoryPort, opportunities: OpportunityRemovalPort, audit: AuditLogPort, transactions: TransactionManager, clock: Clock) => new ResolveReport(reports, opportunities, audit, transactions, clock),
      inject: [ReportRepositoryPort, OpportunityRemovalPort, AuditLogPort, TransactionManager, Clock],
    },
  ],
})
export class ModerationModule {}
