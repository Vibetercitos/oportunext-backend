import { Column, Entity, PrimaryColumn } from 'typeorm';

/** A unique claim is written before SMTP so a retry cannot send twice. */
@Entity('notification_deliveries')
export class NotificationDeliveryOrmEntity {
  @PrimaryColumn({ name: 'idempotency_key', type: 'varchar', length: 64 }) idempotencyKey: string;
  @Column({ name: 'outbox_id', type: 'uuid' }) outboxId: string;
  @Column({ name: 'claimed_at', type: 'timestamptz' }) claimedAt: Date;
  @Column({ name: 'sent_at', type: 'timestamptz', nullable: true }) sentAt: Date | null;
  @Column({ name: 'failed_at', type: 'timestamptz', nullable: true }) failedAt: Date | null;
}
