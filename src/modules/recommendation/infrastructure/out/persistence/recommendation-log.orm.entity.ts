import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import type { ScoreComponents } from '../../../domain/recommendation.js';

/** One row per served recommendation (RNF-08, RNF-09): what was shown, why and with which model. */
@Entity('recommendations')
@Index('IDX_recommendations_volunteer_created', ['volunteerId', 'createdAt'])
export class RecommendationLogOrmEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column('uuid', { name: 'volunteer_id' }) volunteerId!: string;
  @Column('uuid', { name: 'opportunity_id' }) opportunityId!: string;
  @Column('smallint') score!: number;
  @Column('jsonb') components!: ScoreComponents;
  @Column('varchar', { name: 'model_version', length: 40 }) modelVersion!: string;
  @Column('timestamptz', { name: 'created_at' }) createdAt!: Date;
  /** 1-based place in the served list; null in rows from before it was recorded. */
  @Column('smallint', { nullable: true }) position!: number | null;
  /** Time to compute the whole list (RNF-09), the same in all its rows. */
  @Column('integer', { name: 'latency_ms', nullable: true }) latencyMs!: number | null;
  /** First time the volunteer opened it. */
  @Column('timestamptz', { name: 'clicked_at', nullable: true }) clickedAt!: Date | null;
}
