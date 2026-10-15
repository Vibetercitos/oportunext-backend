import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationCountPort } from './application/ports/application-count.port.js';
import { ApplicationRepositoryPort } from './application/ports/application.repository.port.js';
import { ApplicationCountAdapter } from './infrastructure/out/adapters/application-count.adapter.js';
import { ApplicationOrmEntity } from './infrastructure/out/persistence/application.orm.entity.js';
import { TypeOrmApplicationRepository } from './infrastructure/out/persistence/typeorm-application.repository.js';

/** Small public read module so opportunities can show counts without a module cycle. */
@Module({
  imports: [TypeOrmModule.forFeature([ApplicationOrmEntity])],
  providers: [
    { provide: ApplicationRepositoryPort, useClass: TypeOrmApplicationRepository },
    { provide: ApplicationCountPort, useClass: ApplicationCountAdapter },
  ],
  exports: [ApplicationCountPort],
})
export class ApplicationCountModule {}
