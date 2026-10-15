import type { Page } from '../../../../shared/application/pagination.js';
import type { Role } from '../../../../shared/domain/role.js';

export type AuditOutcome = 'allowed' | 'denied';

export interface AuditEventInput {
  actorId: string | null;
  actorRole: Role | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  outcome: AuditOutcome;
  metadata?: Record<string, string>;
}

export interface AuditEvent extends AuditEventInput {
  id: string;
  occurredAt: Date;
  metadata: Record<string, string>;
}

export abstract class AuditLogPort {
  abstract record(input: AuditEventInput): Promise<AuditEvent>;
  abstract listForUser(userId: string, page: number, pageSize: number): Promise<Page<AuditEvent>>;
}
