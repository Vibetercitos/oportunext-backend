import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { Clock } from '../../../../../shared/application/clock.port.js';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import {
  AppliedOpportunitiesPort,
  type RecommendationLogEntry,
  RecommendationLogPort,
} from '../../../application/ports.js';
import { RecommendationLogOrmEntity } from './recommendation-log.orm.entity.js';

@Injectable()
export class TypeOrmRecommendationLog extends RecommendationLogPort {
  constructor(
    private readonly dataSource: DataSource,
    private readonly clock: Clock,
  ) {
    super();
  }

  async record(entries: RecommendationLogEntry[]): Promise<void> {
    if (entries.length === 0) return;
    const createdAt = this.clock.now();
    await currentEntityManager(this.dataSource)
      .getRepository(RecommendationLogOrmEntity)
      .insert(entries.map((entry) => ({ id: crypto.randomUUID(), ...entry, createdAt })));
  }
}

/** Read-only query over `applications` (ADR-005): ids the volunteer already applied to. */
@Injectable()
export class TypeOrmAppliedOpportunities extends AppliedOpportunitiesPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async idsFor(userId: string): Promise<string[]> {
    const rows = (await currentEntityManager(this.dataSource).query(
      'SELECT opportunity_id AS id FROM applications WHERE volunteer_id = $1',
      [userId],
    )) as Array<{ id: string }>;
    return rows.map((row) => row.id);
  }
}
