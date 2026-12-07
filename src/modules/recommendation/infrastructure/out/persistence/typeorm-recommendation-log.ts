import { Injectable } from '@nestjs/common';
import { AttributableRecommendationPort } from '../../../application/ports/attributable-recommendation.port.js';
import { DataSource, IsNull } from 'typeorm';
import type { Clock } from '../../../../../shared/application/clock.port.js';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import {
  AppliedOpportunitiesPort,
  RecommendationFeedbackPort,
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
      .insert(entries.map((entry) => ({ ...entry, createdAt })));
  }
}

@Injectable()
export class TypeOrmAttributableRecommendation extends AttributableRecommendationPort {
  constructor(private readonly dataSource: DataSource) { super(); }
  async wasOpenedBy(id: string, volunteerId: string, opportunityId: string): Promise<boolean> {
    const rows = await currentEntityManager(this.dataSource).query(
      `SELECT 1 FROM recommendations WHERE id = $1 AND volunteer_id = $2
         AND opportunity_id = $3 AND clicked_at IS NOT NULL`,
      [id, volunteerId, opportunityId],
    ) as Array<{ '?column?': number }>;
    return rows.length > 0;
  }
}

/** Clicks on served recommendations, only on the volunteer's own rows. */
@Injectable()
export class TypeOrmRecommendationFeedback extends RecommendationFeedbackPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async markClicked(id: string, volunteerId: string, at: Date): Promise<boolean> {
    const result = await currentEntityManager(this.dataSource)
      .getRepository(RecommendationLogOrmEntity)
      .update({ id, volunteerId, clickedAt: IsNull() }, { clickedAt: at });
    return (result.affected ?? 0) > 0;
  }

  existsFor(id: string, volunteerId: string): Promise<boolean> {
    return currentEntityManager(this.dataSource)
      .getRepository(RecommendationLogOrmEntity)
      .existsBy({ id, volunteerId });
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
