import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserOrmEntity } from '../../../../identity/infrastructure/out/persistence/user.orm.entity.js';
import { OpportunityOrmEntity } from '../../../../opportunity/infrastructure/out/persistence/opportunity.orm.entity.js';
import { APPLICATION_STATUSES, type ApplicationStatus, type ApplicationSource } from '../../../domain/application.js';

/**
 * The relations to `opportunities` and `users` only protect integrity; this
 * module never writes those tables.
 */
@Entity('applications')
@Index('UQ_applications_opportunity_volunteer', ['opportunityId', 'volunteerId'], {
  unique: true,
})
@Index('IDX_applications_volunteer_created', ['volunteerId', 'createdAt'])
export class ApplicationOrmEntity {
  @PrimaryColumn('uuid', { primaryKeyConstraintName: 'PK_applications_id' })
  id!: string;

  @Column('uuid', { name: 'opportunity_id' })
  opportunityId!: string;

  @ManyToOne(() => OpportunityOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'opportunity_id',
    foreignKeyConstraintName: 'FK_applications_opportunity',
  })
  opportunity?: OpportunityOrmEntity;

  @Column('uuid', { name: 'volunteer_id' })
  volunteerId!: string;

  @ManyToOne(() => UserOrmEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'volunteer_id',
    foreignKeyConstraintName: 'FK_applications_volunteer',
  })
  volunteer?: UserOrmEntity;

  @Column({ type: 'enum', enum: APPLICATION_STATUSES, enumName: 'application_status' })
  status!: ApplicationStatus;

  @Column({ type: 'varchar', length: 24, default: 'direct' })
  source!: ApplicationSource;

  @Column({ name: 'recommendation_id', type: 'uuid', nullable: true })
  recommendationId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
