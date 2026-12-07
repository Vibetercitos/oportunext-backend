import { Module } from '@nestjs/common';
import { TransactionManager } from '../../shared/application/transaction-manager.port.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProfileModule } from '../profile/profile.module.js';
import { ApplicationCountModule } from './application-count.module.js';
import { OpportunityModule } from '../opportunity/opportunity.module.js';
import { RecommendationModule } from '../recommendation/recommendation.module.js';
import { AttributableRecommendationPort } from '../recommendation/application/ports/attributable-recommendation.port.js';
import { OpportunityPort as PublicOpportunityPort } from '../opportunity/application/ports/opportunity.port.js';
import { OpportunityQueryPort } from '../opportunity/application/ports/opportunity.query.port.js';
import { AuditModule } from '../audit/audit.module.js';
import { AuditLogPort } from '../audit/application/ports/audit-log.port.js';
import { ApplicationOrmEntity } from './infrastructure/out/persistence/application.orm.entity.js';
import { NotificationOutboxOrmEntity } from '../notification/infrastructure/notification-outbox.orm.entity.js';
import { TypeOrmApplicationRepository } from './infrastructure/out/persistence/typeorm-application.repository.js';
import { ApplicationRepositoryPort } from './application/ports/application.repository.port.js';
import { OpportunityPort } from './application/ports/opportunity.port.js';
import { ProfileLookupPort } from './application/ports/profile-lookup.port.js';
import { ProfileModuleAdapter } from './infrastructure/out/adapters/profile-module.adapter.js';
import { ApplicationOpportunityAdapter } from './infrastructure/out/adapters/application-opportunity.adapter.js';
import { EventEmitterPort } from './application/ports/event-emitter.port.js';
import { EventEmitterAdapter } from './infrastructure/out/adapters/event-emitter.adapter.js';
import { ApplyUseCase } from './application/use-cases/apply.use-case.js';
import { ListOwnApplicationsUseCase } from './application/use-cases/list-own-applications.use-case.js';
import { WithdrawApplicationUseCase } from './application/use-cases/withdraw-application.use-case.js';
import { ListApplicantsUseCase } from './application/use-cases/list-applicants.use-case.js';
import { ChangeApplicationStatusUseCase } from './application/use-cases/change-application-status.use-case.js';
import { GetApplicationCvUrlUseCase } from './application/use-cases/get-application-cv-url.use-case.js';
import { FindOwnApplicationUseCase } from './application/use-cases/find-own-application.use-case.js';
import { GetApplicantUseCase } from './application/use-cases/get-applicant.use-case.js';
import { ApplicationController } from './infrastructure/in/http/application.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([ApplicationOrmEntity, NotificationOutboxOrmEntity]), ProfileModule, AuditModule, OpportunityModule, RecommendationModule, ApplicationCountModule],
  controllers: [ApplicationController],
  providers: [
    { provide: ApplicationRepositoryPort, useClass: TypeOrmApplicationRepository },
    { provide: OpportunityPort, useFactory: (publicPort: PublicOpportunityPort, query: OpportunityQueryPort) => new ApplicationOpportunityAdapter(publicPort, query), inject: [PublicOpportunityPort, OpportunityQueryPort] },
    { provide: ProfileLookupPort, useClass: ProfileModuleAdapter },
    { provide: EventEmitterPort, useClass: EventEmitterAdapter },
    {
      provide: ApplyUseCase,
      useFactory: (repo: ApplicationRepositoryPort, profile: ProfileLookupPort, opportunities: OpportunityPort, recommendations: AttributableRecommendationPort) =>
        new ApplyUseCase(repo, profile, opportunities, recommendations),
      inject: [ApplicationRepositoryPort, ProfileLookupPort, OpportunityPort, AttributableRecommendationPort],
    },
    {
      provide: ListOwnApplicationsUseCase,
      useFactory: (repo: ApplicationRepositoryPort, opportunities: OpportunityPort) =>
        new ListOwnApplicationsUseCase(repo, opportunities),
      inject: [ApplicationRepositoryPort, OpportunityPort],
    },
    {
      provide: WithdrawApplicationUseCase,
      useFactory: (repo: ApplicationRepositoryPort) => new WithdrawApplicationUseCase(repo),
      inject: [ApplicationRepositoryPort],
    },
    {
      provide: FindOwnApplicationUseCase,
      useFactory: (repo: ApplicationRepositoryPort) => new FindOwnApplicationUseCase(repo),
      inject: [ApplicationRepositoryPort],
    },
    {
      provide: ListApplicantsUseCase,
      useFactory: (repo: ApplicationRepositoryPort, profile: ProfileLookupPort, opportunities: OpportunityPort, audit: AuditLogPort) =>
        new ListApplicantsUseCase(repo, profile, opportunities, audit),
      inject: [ApplicationRepositoryPort, ProfileLookupPort, OpportunityPort, AuditLogPort],
    },
    {
      provide: GetApplicantUseCase,
      useFactory: (repo: ApplicationRepositoryPort, profile: ProfileLookupPort, opportunities: OpportunityPort, audit: AuditLogPort) =>
        new GetApplicantUseCase(repo, profile, opportunities, audit),
      inject: [ApplicationRepositoryPort, ProfileLookupPort, OpportunityPort, AuditLogPort],
    },
    {
      provide: ChangeApplicationStatusUseCase,
      useFactory: (repo: ApplicationRepositoryPort, events: EventEmitterPort, opportunities: OpportunityPort, transactions: TransactionManager) =>
        new ChangeApplicationStatusUseCase(repo, events, opportunities, transactions),
      inject: [ApplicationRepositoryPort, EventEmitterPort, OpportunityPort, TransactionManager],
    },
    {
      provide: GetApplicationCvUrlUseCase,
      useFactory: (repo: ApplicationRepositoryPort, opportunities: OpportunityPort, profile: ProfileLookupPort, audit: AuditLogPort) =>
        new GetApplicationCvUrlUseCase(repo, opportunities, profile, audit),
      inject: [ApplicationRepositoryPort, OpportunityPort, ProfileLookupPort, AuditLogPort],
    },
  ],
  exports: [ApplicationCountModule, OpportunityPort, EventEmitterPort],
})
export class ApplicationModule {}
