import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

@Entity('notificaciones_enviadas')
export class NotificacionEnviadaOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column('varchar', { length: 64, name: 'idempotency_key' })
  @Index('UQ_notificaciones_enviadas_idempotency_key', { unique: true })
  idempotencyKey!: string;

  @Column('uuid', { name: 'application_id' })
  applicationId!: string;

  @Column('varchar', { length: 30, name: 'status_notified' })
  statusNotified!: string;

  @CreateDateColumn({ name: 'sent_at', type: 'timestamptz' })
  sentAt!: Date;
}
