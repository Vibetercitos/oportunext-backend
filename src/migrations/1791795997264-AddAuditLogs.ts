import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAuditLogs1791795997264 implements MigrationInterface {
  name = 'AddAuditLogs1791795997264';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "audit_logs" (
      "id" uuid NOT NULL, "actor_id" uuid, "actor_role" character varying(20),
      "action" character varying(80) NOT NULL, "resource_type" character varying(40) NOT NULL,
      "resource_id" uuid, "outcome" character varying(20) NOT NULL,
      "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb, "occurred_at" TIMESTAMP WITH TIME ZONE NOT NULL,
      CONSTRAINT "PK_audit_logs_id" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(`CREATE INDEX "IDX_audit_logs_actor_time" ON "audit_logs" ("actor_id", "occurred_at")`);
    await queryRunner.query(`CREATE INDEX "IDX_audit_logs_resource_time" ON "audit_logs" ("resource_type", "resource_id", "occurred_at")`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_audit_logs_resource_time"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_audit_logs_actor_time"`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
  }
}
