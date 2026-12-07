import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMetrics1792150000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE metrics_measurement (
      family varchar(32) PRIMARY KEY,
      started_at timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query(`INSERT INTO metrics_measurement (family) VALUES
      ('views'), ('outbound_clicks'), ('application_attribution')`);
    await queryRunner.query(`CREATE TABLE opportunity_views (
      id uuid PRIMARY KEY,
      opportunity_id uuid NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      visitor_key char(64) NOT NULL,
      viewed_at timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query(`CREATE INDEX IDX_opportunity_views_opportunity_time ON opportunity_views (opportunity_id, viewed_at)`);
    await queryRunner.query(`CREATE INDEX IDX_opportunity_views_time_visitor ON opportunity_views (viewed_at, visitor_key)`);
    await queryRunner.query(`CREATE TABLE external_outbound_clicks (
      id uuid PRIMARY KEY,
      opportunity_id uuid NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      clicked_at timestamptz NOT NULL DEFAULT now()
    )`);
    await queryRunner.query(`CREATE INDEX IDX_external_outbound_clicks_opportunity_time ON external_outbound_clicks (opportunity_id, clicked_at)`);
    await queryRunner.query(`ALTER TABLE applications
      ADD COLUMN source varchar(24) NOT NULL DEFAULT 'direct',
      ADD COLUMN recommendation_id uuid REFERENCES recommendations(id) ON DELETE RESTRICT,
      ADD CONSTRAINT applications_source_check CHECK (source IN ('search', 'map', 'recommendation', 'organization_profile', 'direct')),
      ADD CONSTRAINT applications_recommendation_check CHECK (
        (source = 'recommendation' AND recommendation_id IS NOT NULL)
        OR (source <> 'recommendation' AND recommendation_id IS NULL)
      )`);
    await queryRunner.query(`CREATE INDEX IDX_applications_recommendation ON applications (recommendation_id) WHERE recommendation_id IS NOT NULL`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IDX_applications_recommendation`);
    await queryRunner.query(`ALTER TABLE applications DROP CONSTRAINT applications_recommendation_check, DROP CONSTRAINT applications_source_check,
      DROP COLUMN recommendation_id, DROP COLUMN source`);
    await queryRunner.query(`DROP TABLE external_outbound_clicks`);
    await queryRunner.query(`DROP TABLE opportunity_views`);
    await queryRunner.query(`DROP TABLE metrics_measurement`);
  }
}
