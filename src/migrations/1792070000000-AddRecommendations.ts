import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRecommendations1792070000000 implements MigrationInterface {
  name = 'AddRecommendations1792070000000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "recommendations" (
      "id" uuid NOT NULL,
      "volunteer_id" uuid NOT NULL,
      "opportunity_id" uuid NOT NULL,
      "score" smallint NOT NULL,
      "components" jsonb NOT NULL,
      "model_version" character varying(40) NOT NULL,
      "created_at" TIMESTAMP WITH TIME ZONE NOT NULL,
      CONSTRAINT "PK_recommendations_id" PRIMARY KEY ("id")
    )`);
    await queryRunner.query(`CREATE INDEX "IDX_recommendations_volunteer_created" ON "recommendations" ("volunteer_id", "created_at")`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_recommendations_volunteer_created"`);
    await queryRunner.query(`DROP TABLE "recommendations"`);
  }
}
