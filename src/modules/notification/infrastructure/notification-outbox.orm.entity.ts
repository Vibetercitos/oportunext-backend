import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Written atomically with an application status change. */
@Entity('notification_outbox')
export class NotificationOutboxOrmEntity {
  @PrimaryColumn('uuid') id: string;
  @Column({ name: 'application_id', type: 'uuid' }) applicationId: string;
  @Column({ name: 'volunteer_id', type: 'uuid' }) volunteerId: string;
  @Column({ name: 'new_status', type: 'varchar', length: 30 }) newStatus: string;
  @Column({ name: 'changed_at', type: 'timestamptz' }) changedAt: Date;
  @Column({ name: 'enqueued_at', type: 'timestamptz', nullable: true }) enqueuedAt: Date | null;
}
