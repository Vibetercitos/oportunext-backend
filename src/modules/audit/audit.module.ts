import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogPort } from './application/ports/audit-log.port.js';
import { AuditController } from './infrastructure/in/http/audit.controller.js';
import { AuditLogOrmEntity } from './infrastructure/out/persistence/audit-log.orm.entity.js';
import { TypeOrmAuditLogRepository } from './infrastructure/out/persistence/typeorm-audit-log.repository.js';

@Module({
  imports: [TypeOrmModule.forFeature([AuditLogOrmEntity])],
  controllers: [AuditController],
  providers: [{ provide: AuditLogPort, useClass: TypeOrmAuditLogRepository }],
  exports: [AuditLogPort],
})
export class AuditModule {}
