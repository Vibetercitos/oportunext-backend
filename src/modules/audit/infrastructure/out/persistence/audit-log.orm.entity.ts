import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import type { Role } from '../../../../../shared/domain/role.js';
import type { AuditOutcome } from '../../../application/ports/audit-log.port.js';

@Entity('audit_logs')
@Index('IDX_audit_logs_actor_time', ['actorId', 'occurredAt'])
@Index('IDX_audit_logs_resource_time', ['resourceType', 'resourceId', 'occurredAt'])
export class AuditLogOrmEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column('uuid', { name: 'actor_id', nullable: true }) actorId!: string | null;
  @Column('varchar', { name: 'actor_role', length: 20, nullable: true }) actorRole!: Role | null;
  @Column('varchar', { length: 80 }) action!: string;
  @Column('varchar', { name: 'resource_type', length: 40 }) resourceType!: string;
  @Column('uuid', { name: 'resource_id', nullable: true }) resourceId!: string | null;
  @Column('varchar', { length: 20 }) outcome!: AuditOutcome;
  @Column('jsonb', { default: () => "'{}'::jsonb" }) metadata!: Record<string, string>;
  @Column('timestamptz', { name: 'occurred_at' }) occurredAt!: Date;
}
