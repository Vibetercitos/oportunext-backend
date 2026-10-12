import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProfileModule } from '../profile/profile.module.js';
import { ApplicationOrmEntity } from './infrastructure/out/persistence/application.orm.entity.js';
import { TypeOrmApplicationRepository } from './infrastructure/out/persistence/typeorm-application.repository.js';
import { ApplicationRepositoryPort } from './application/ports/application.repository.port.js';
import { PerfilLookupPort } from './application/ports/perfil-lookup.port.js';
import { PerfilesModuleAdapter } from './infrastructure/out/adapters/perfiles-module.adapter.js';
import { EventEmitterPort } from './application/ports/event-emitter.port.js';
import { EventEmitterAdapter } from './infrastructure/out/adapters/event-emitter.adapter.js';
import { ApplyUseCase } from './application/use-cases/apply.use-case.js';
import { ListOwnApplicationsUseCase } from './application/use-cases/list-own-applications.use-case.js';
import { WithdrawApplicationUseCase } from './application/use-cases/withdraw-application.use-case.js';
import { ListApplicantsUseCase } from './application/use-cases/list-applicants.use-case.js';
import { ChangeApplicationStatusUseCase } from './application/use-cases/change-application-status.use-case.js';
import { ApplicationController } from './infrastructure/in/http/application.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([ApplicationOrmEntity]), ProfileModule],
  controllers: [ApplicationController],
  providers: [
    {
      provide: ApplicationRepositoryPort,
      useClass: TypeOrmApplicationRepository,
    },
    {
      provide: PerfilLookupPort,
      useClass: PerfilesModuleAdapter,
    },
    {
      provide: EventEmitterPort,
      useClass: EventEmitterAdapter,
    },
    {
      provide: ApplyUseCase,
      useFactory: (
        repo: ApplicationRepositoryPort,
        perfil: PerfilLookupPort,
      ) => new ApplyUseCase(repo, perfil),
      inject: [ApplicationRepositoryPort, PerfilLookupPort],
    },
    {
      provide: ListOwnApplicationsUseCase,
      useFactory: (repo: ApplicationRepositoryPort) =>
        new ListOwnApplicationsUseCase(repo),
      inject: [ApplicationRepositoryPort],
    },
    {
      provide: WithdrawApplicationUseCase,
      useFactory: (repo: ApplicationRepositoryPort) =>
        new WithdrawApplicationUseCase(repo),
      inject: [ApplicationRepositoryPort],
    },
    {
      provide: ListApplicantsUseCase,
      useFactory: (
        repo: ApplicationRepositoryPort,
        perfil: PerfilLookupPort,
      ) => new ListApplicantsUseCase(repo, perfil),
      inject: [ApplicationRepositoryPort, PerfilLookupPort],
    },
    {
      provide: ChangeApplicationStatusUseCase,
      useFactory: (
        repo: ApplicationRepositoryPort,
        eventEmitter: EventEmitterPort,
      ) => new ChangeApplicationStatusUseCase(repo, eventEmitter),
      inject: [ApplicationRepositoryPort, EventEmitterPort],
    },
  ],
  exports: [ApplicationRepositoryPort, EventEmitterPort],
})
export class ApplicationModule {}
