import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Clock } from '../../shared/application/clock.port.js';
import type { Env } from '../../shared/config/env.js';
import { IdentityModule } from '../identity/identity.module.js';
import { OnboardingAccountPort } from '../identity/application/ports/onboarding-account.port.js';
import { OpportunityModule } from '../opportunity/opportunity.module.js';
import { OrganizationOpportunityMilestone } from '../opportunity/application/ports/organization-opportunity-milestone.port.js';
import { ProfileModule } from '../profile/profile.module.js';
import { ProfileCompletionPort } from '../profile/application/ports/profile-completion.port.js';
import { OnboardingGuide } from './application/onboarding-guide.js';
import { OnboardingRepository } from './application/ports/onboarding.repository.port.js';
import { OnboardingController } from './infrastructure/in/onboarding.controller.js';
import { OnboardingOrmEntity } from './infrastructure/out/onboarding.orm.entity.js';
import { TypeOrmOnboardingRepository } from './infrastructure/out/typeorm-onboarding.repository.js';

@Module({
  imports: [IdentityModule, ProfileModule, OpportunityModule, TypeOrmModule.forFeature([OnboardingOrmEntity])],
  controllers: [OnboardingController],
  providers: [
    { provide: OnboardingRepository, useClass: TypeOrmOnboardingRepository },
    { provide: OnboardingGuide,
      inject: [OnboardingAccountPort, ProfileCompletionPort, OrganizationOpportunityMilestone, OnboardingRepository, Clock, ConfigService],
      useFactory: (accounts: OnboardingAccountPort, profiles: ProfileCompletionPort, opportunities: OrganizationOpportunityMilestone,
        repository: OnboardingRepository, clock: Clock, config: ConfigService<Env, true>) =>
        new OnboardingGuide(accounts, profiles, opportunities, repository, clock, config.get('ONBOARDING_WELCOME_FROM', { infer: true })),
    },
  ],
})
export class OnboardingModule {}
