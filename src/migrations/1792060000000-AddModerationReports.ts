import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddModerationReports1792060000000 implements MigrationInterface {
  name = 'AddModerationReports1792060000000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "denuncias" (
      "id" uuid NOT NULL,
      "convocatoria_id" uuid NOT NULL,
      "voluntario_id" uuid NOT NULL,
      "reason" character varying(30) NOT NULL,
      "comment" character varying(1000),
      "status" character varying(20) NOT NULL,
      "resolution_reason" character varying(500),
      "resolved_by" uuid,
      "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
      "resolved_at" TIMESTAMP WITH TIME ZONE,
      CONSTRAINT "PK_denuncias_id" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_denuncias_opportunity_volunteer" ON "denuncias" ("convocatoria_id", "voluntario_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_denuncias_status_created" ON "denuncias" ("status", "created_at")`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_denuncias_status_created"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_denuncias_opportunity_volunteer"`);
    await queryRunner.query(`DROP TABLE "denuncias"`);
  }
}
