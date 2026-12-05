import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ADR-023: some official sources only publish last cycle's deadline and say
 * the next one is usually on the same date. Ingestion then estimates it and
 * flags it, so the calendar and the detail show it as «estimado».
 */
export class AddDeadlineEstimated1792140000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE opportunities ADD COLUMN deadline_estimated boolean NOT NULL DEFAULT false',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE opportunities DROP COLUMN deadline_estimated');
  }
}
