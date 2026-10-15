import { Inject, Injectable, Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import { AuditLogPort, type AuditEvent, type AuditEventInput } from '../../../application/ports/audit-log.port.js';
import { AuditLogOrmEntity } from './audit-log.orm.entity.js';

const SAFE_METADATA_KEYS = new Set(['reason', 'organizationId', 'opportunityId', 'applicationId', 'userId']);

@Injectable()
export class TypeOrmAuditLogRepository extends AuditLogPort {
  private readonly logger = new Logger('AuditLog');
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) { super(); }

  private get repository() {
    return currentEntityManager(this.dataSource).getRepository(AuditLogOrmEntity);
  }

  async record(input: AuditEventInput): Promise<AuditEvent> {
    const metadata = Object.fromEntries(Object.entries(input.metadata ?? {}).filter(([key]) => SAFE_METADATA_KEYS.has(key)));
    const event: AuditEvent = { ...input, id: crypto.randomUUID(), occurredAt: new Date(), metadata };
    await this.repository.insert(event);
    this.logger.log(JSON.stringify({ id: event.id, actorId: event.actorId, actorRole: event.actorRole, action: event.action, resourceType: event.resourceType, resourceId: event.resourceId, outcome: event.outcome, occurredAt: event.occurredAt.toISOString() }));
    return event;
  }

  async listForUser(userId: string, page: number, pageSize: number) {
    const [rows, total] = await this.repository.createQueryBuilder('audit')
      .where('audit.actorId = :userId OR (audit.resourceType IN (:...types) AND audit.resourceId = :userId)', { userId, types: ['user', 'cv', 'profile'] })
      .orderBy('audit.occurredAt', 'DESC')
      .skip((page - 1) * pageSize).take(pageSize).getManyAndCount();
    return {
      items: rows.map((row) => ({
        id: row.id,
        actorId: row.actorId,
        actorRole: row.actorRole,
        action: row.action,
        resourceType: row.resourceType,
        resourceId: row.resourceId,
        outcome: row.outcome,
        metadata: row.metadata,
        occurredAt: row.occurredAt,
      })),
      total, page, pageSize,
    };
  }
}
