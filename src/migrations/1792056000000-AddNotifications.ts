import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNotifications1792056000000 implements MigrationInterface {
  name = 'AddNotifications1792056000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "notification_outbox" (
      "id" uuid NOT NULL,
      "application_id" uuid NOT NULL,
      "volunteer_id" uuid NOT NULL,
      "new_status" character varying(30) NOT NULL,
      "changed_at" TIMESTAMP WITH TIME ZONE NOT NULL,
      "enqueued_at" TIMESTAMP WITH TIME ZONE,
      CONSTRAINT "PK_notification_outbox_id" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(`CREATE INDEX "IDX_notification_outbox_pending" ON "notification_outbox" ("changed_at") WHERE "enqueued_at" IS NULL`);
    await queryRunner.query(`CREATE TABLE "notification_deliveries" (
      "idempotency_key" character varying(64) NOT NULL,
      "outbox_id" uuid NOT NULL,
      "claimed_at" TIMESTAMP WITH TIME ZONE NOT NULL,
      "sent_at" TIMESTAMP WITH TIME ZONE,
      "failed_at" TIMESTAMP WITH TIME ZONE,
      CONSTRAINT "PK_notification_deliveries_key" PRIMARY KEY ("idempotency_key")
    )`);
    await queryRunner.query(`CREATE INDEX "IDX_notification_deliveries_outbox" ON "notification_deliveries" ("outbox_id")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_notification_deliveries_outbox"`);
    await queryRunner.query(`DROP TABLE "notification_deliveries"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_notification_outbox_pending"`);
    await queryRunner.query(`DROP TABLE "notification_outbox"`);
  }
}
