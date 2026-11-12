import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import type { ReportReason, ReportStatus } from '../../../domain/report.js';

@Entity('denuncias')
@Index('UQ_denuncias_opportunity_volunteer', ['opportunityId', 'volunteerId'], { unique: true })
@Index('IDX_denuncias_status_created', ['status', 'createdAt'])
export class ReportOrmEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column('uuid', { name: 'convocatoria_id' }) opportunityId!: string;
  @Column('uuid', { name: 'voluntario_id' }) volunteerId!: string;
  @Column('varchar', { length: 30 }) reason!: ReportReason;
  @Column('varchar', { length: 1000, nullable: true }) comment!: string | null;
  @Column('varchar', { length: 20 }) status!: ReportStatus;
  @Column('varchar', { name: 'resolution_reason', length: 500, nullable: true }) resolutionReason!: string | null;
  @Column('uuid', { name: 'resolved_by', nullable: true }) resolvedBy!: string | null;
  @Column('timestamptz', { name: 'created_at' }) createdAt!: Date;
  @Column('timestamptz', { name: 'resolved_at', nullable: true }) resolvedAt!: Date | null;
}
