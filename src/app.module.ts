import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { type Env, validateEnv } from './shared/config/env.js';
import { HealthController } from './shared/health/health.controller.js';
import { AllExceptionsFilter } from './shared/http/all-exceptions.filter.js';
import { createValidationPipe } from './shared/http/validation.pipe.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { LocationModule } from './modules/location/location.module.js';
import { OpportunityModule } from './modules/opportunity/opportunity.module.js';
import { ProfileModule } from './modules/profile/profile.module.js';
import { ApplicationModule } from './modules/application/application.module.js';
import { AuditModule } from './modules/audit/audit.module.js';
import { ModerationModule } from './modules/moderation/moderation.module.js';
import { RecommendationModule } from './modules/recommendation/recommendation.module.js';
import { OnboardingModule } from './modules/onboarding/onboarding.module.js';
import { MetricsModule } from './modules/metrics/metrics.module.js';
import { SharedModule } from './shared/infrastructure/shared.module.js';
import { SecurityModule } from './shared/security/security.module.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ext = __filename.endsWith('.ts') ? 'ts' : 'js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => {
        const migrationsRun = config.get('DB_MIGRATIONS_RUN', { infer: true });
        return {
          type: 'postgres',
          host: config.get('DB_HOST', { infer: true }),
          port: config.get('DB_PORT', { infer: true }),
          username: config.get('DB_USERNAME', { infer: true }),
          password: config.get('DB_PASSWORD', { infer: true }),
          database: config.get('DB_NAME', { infer: true }),
          // Each module registers its ORM models with TypeOrmModule.forFeature.
          // A glob would make TypeORM import .ts files natively, which fails
          // under Vitest.
          autoLoadEntities: true,
          // Schema changes only ever come from reviewed migrations — never from
          // entity drift at boot. Run `npm run migration:run` as part of deploy.
          synchronize: false,
          migrationsRun,
          ...(migrationsRun && {
            migrations: [join(__dirname, `./migrations/*.${ext}`)],
          }),
        };
      },
    }),
    SharedModule,
    SecurityModule,
    IdentityModule,
    LocationModule,
    OpportunityModule,
    ProfileModule,
    ApplicationModule,
    AuditModule,
    ModerationModule,
    RecommendationModule,
    OnboardingModule,
    MetricsModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_PIPE, useFactory: createValidationPipe },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
