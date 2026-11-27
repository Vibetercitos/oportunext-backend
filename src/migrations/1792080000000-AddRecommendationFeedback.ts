import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Position, latency and first click of each served recommendation; nullable, old rows stay NULL. */
export class AddRecommendationFeedback1792080000000 implements MigrationInterface {
  name = 'AddRecommendationFeedback1792080000000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "recommendations"
      ADD COLUMN "position" smallint,
      ADD COLUMN "latency_ms" integer,
      ADD COLUMN "clicked_at" TIMESTAMP WITH TIME ZONE`);
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "recommendations"
      DROP COLUMN "clicked_at",
      DROP COLUMN "latency_ms",
      DROP COLUMN "position"`);
  }
}
