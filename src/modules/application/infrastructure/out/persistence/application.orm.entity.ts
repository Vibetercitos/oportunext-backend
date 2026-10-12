import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { ApplicationStatus } from '../../../domain/application.js';

@Entity('postulaciones')
@Index('UQ_postulaciones_opportunity_volunteer', ['opportunityId', 'volunteerId'], {
  unique: true,
})
export class ApplicationOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column('uuid', { name: 'convocatoria_id' })
  opportunityId!: string;

  @Column('uuid', { name: 'voluntario_id' })
  volunteerId!: string;

  @Column('varchar', { length: 30 })
  status!: ApplicationStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
