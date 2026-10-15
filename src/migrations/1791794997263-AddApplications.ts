import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddApplications1791794997263 implements MigrationInterface {
  name = 'AddApplications1791794997263';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "applications" (
      "id" uuid NOT NULL,
      "opportunity_id" uuid NOT NULL,
      "volunteer_id" uuid NOT NULL,
      "status" character varying(30) NOT NULL,
      "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      CONSTRAINT "PK_applications_id" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(`CREATE UNIQUE INDEX "UQ_applications_opportunity_volunteer" ON "applications" ("opportunity_id", "volunteer_id")`);
    await queryRunner.query(`CREATE INDEX "IDX_applications_volunteer_created" ON "applications" ("volunteer_id", "created_at")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_applications_volunteer_created"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_applications_opportunity_volunteer"`);
    await queryRunner.query(`DROP TABLE "applications"`);
  }
}
