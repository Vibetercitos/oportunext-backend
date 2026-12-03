import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOnboardingProgress1792120000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE onboarding_progress (
      id uuid PRIMARY KEY,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role varchar(10) NOT NULL,
      organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
      status varchar(20) NOT NULL DEFAULT 'not_started',
      primary_step varchar(10) NOT NULL DEFAULT 'pending',
      secondary_step varchar(10) NOT NULL DEFAULT 'pending',
      welcome_claimed_at timestamptz,
      completed_at timestamptz,
      acknowledged_at timestamptz,
      CHECK ((role = 'volunteer' AND organization_id IS NULL) OR
        (role = 'manager' AND organization_id IS NOT NULL)),
      CHECK (status IN ('not_started', 'in_progress', 'dismissed', 'completed')),
      CHECK (primary_step IN ('pending', 'completed') OR (role = 'manager' AND primary_step = 'omitted')),
      CHECK (secondary_step IN ('pending', 'completed')),
      CHECK ((status = 'completed') = (completed_at IS NOT NULL)),
      CHECK (acknowledged_at IS NULL OR completed_at IS NOT NULL)
    )`);
    await queryRunner.query(`CREATE UNIQUE INDEX onboarding_volunteer_scope
      ON onboarding_progress (user_id) WHERE organization_id IS NULL`);
    await queryRunner.query(`CREATE UNIQUE INDEX onboarding_manager_scope
      ON onboarding_progress (user_id, organization_id) WHERE organization_id IS NOT NULL`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE onboarding_progress');
  }
}
