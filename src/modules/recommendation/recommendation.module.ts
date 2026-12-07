import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Clock } from '../../shared/application/clock.port.js';
import { OpportunityCatalogPort } from '../opportunity/application/ports/opportunity-catalog.port.js';
import { OpportunityModule } from '../opportunity/opportunity.module.js';
import { ProfileRepositoryPort } from '../profile/application/ports/profile.repository.port.js';
import { ProfileModule } from '../profile/profile.module.js';
import { GetRecommendations } from './application/get-recommendations.use-case.js';
import { AttributableRecommendationPort } from './application/ports/attributable-recommendation.port.js';
import { MarkRecommendationClicked } from './application/mark-recommendation-clicked.use-case.js';
import {
  AppliedOpportunitiesPort,
  CandidatesPort,
  RecommendationFeedbackPort,
  RecommendationLogPort,
  VolunteerProfilePort,
} from './application/ports.js';
import { RecommendationController } from './infrastructure/in/http/recommendation.controller.js';
import {
  OpportunityCatalogCandidates,
  ProfileModuleVolunteers,
} from './infrastructure/out/adapters/module-adapters.js';
import { RecommendationLogOrmEntity } from './infrastructure/out/persistence/recommendation-log.orm.entity.js';
import {
  TypeOrmAppliedOpportunities,
  TypeOrmAttributableRecommendation,
  TypeOrmRecommendationFeedback,
  TypeOrmRecommendationLog,
} from './infrastructure/out/persistence/typeorm-recommendation-log.js';

/** Matching IA, first stage (ADR-018): content-based recommendations for volunteers. */
@Module({
  imports: [TypeOrmModule.forFeature([RecommendationLogOrmEntity]), OpportunityModule, ProfileModule],
  controllers: [RecommendationController],
  providers: [
    {
      provide: VolunteerProfilePort,
      useFactory: (profiles: ProfileRepositoryPort) => new ProfileModuleVolunteers(profiles),
      inject: [ProfileRepositoryPort],
    },
    {
      provide: CandidatesPort,
      useFactory: (catalog: OpportunityCatalogPort) => new OpportunityCatalogCandidates(catalog),
      inject: [OpportunityCatalogPort],
    },
    {
      provide: AppliedOpportunitiesPort,
      useFactory: (dataSource: DataSource) => new TypeOrmAppliedOpportunities(dataSource),
      inject: [DataSource],
    },
    { provide: AttributableRecommendationPort, useClass: TypeOrmAttributableRecommendation },
    {
      provide: RecommendationLogPort,
      useFactory: (dataSource: DataSource, clock: Clock) => new TypeOrmRecommendationLog(dataSource, clock),
      inject: [DataSource, Clock],
    },
    {
      provide: GetRecommendations,
      useFactory: (
        profiles: VolunteerProfilePort,
        candidates: CandidatesPort,
        applied: AppliedOpportunitiesPort,
        log: RecommendationLogPort,
      ) => new GetRecommendations(profiles, candidates, applied, log),
      inject: [VolunteerProfilePort, CandidatesPort, AppliedOpportunitiesPort, RecommendationLogPort],
    },
    {
      provide: RecommendationFeedbackPort,
      useFactory: (dataSource: DataSource) => new TypeOrmRecommendationFeedback(dataSource),
      inject: [DataSource],
    },
    {
      provide: MarkRecommendationClicked,
      useFactory: (feedback: RecommendationFeedbackPort, clock: Clock) => new MarkRecommendationClicked(feedback, clock),
      inject: [RecommendationFeedbackPort, Clock],
    },
  ],
  exports: [AttributableRecommendationPort],
})
export class RecommendationModule {}
