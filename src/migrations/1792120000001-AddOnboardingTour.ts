import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOnboardingTour1792120000001 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE onboarding_progress
      ADD COLUMN tour_step smallint NOT NULL DEFAULT 0,
      ADD COLUMN tour_paused boolean NOT NULL DEFAULT true,
      ADD COLUMN tour_finished_at timestamptz,
      ADD CONSTRAINT onboarding_tour_step_range CHECK (tour_step BETWEEN 0 AND 3)`);
    // Preserve the place reached in the previous guide and avoid replaying a completed one.
    await queryRunner.query(`UPDATE onboarding_progress SET
      tour_step = CASE
        WHEN role = 'volunteer' AND secondary_step = 'completed' THEN 2
        WHEN role = 'manager' AND secondary_step = 'completed' THEN 3
        WHEN role = 'manager' AND primary_step <> 'pending' THEN 1
        ELSE 0 END,
      tour_paused = status <> 'in_progress',
      tour_finished_at = CASE WHEN status = 'completed' THEN completed_at ELSE NULL END`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE onboarding_progress
      DROP CONSTRAINT onboarding_tour_step_range,
      DROP COLUMN tour_finished_at,
      DROP COLUMN tour_paused,
      DROP COLUMN tour_step`);
  }
}
