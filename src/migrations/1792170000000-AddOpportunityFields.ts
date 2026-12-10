import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Academic fields of the external opportunities (openspec
 * add-clasificacion-areas, D5): written only by the classifier job and by an
 * administrator's correction, never by the ingestion upsert. `fields = '{}'`
 * means unclassified. The GIN index serves the `&&` filter of the search.
 */
export class AddOpportunityFields1792170000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE opportunity_field_source AS ENUM ('model', 'manual')`,
    );
    await queryRunner.query(`ALTER TABLE opportunities
      ADD COLUMN fields text[] NOT NULL DEFAULT '{}',
      ADD COLUMN field_confidence real,
      ADD COLUMN field_model_version varchar(40),
      ADD COLUMN field_input_hash char(64),
      ADD COLUMN field_source opportunity_field_source,
      ADD COLUMN field_classified_at timestamptz`);
    await queryRunner.query(
      `CREATE INDEX "IDX_opportunities_fields" ON opportunities USING GIN (fields)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_opportunities_fields"`);
    await queryRunner.query(`ALTER TABLE opportunities
      DROP COLUMN field_classified_at,
      DROP COLUMN field_source,
      DROP COLUMN field_input_hash,
      DROP COLUMN field_model_version,
      DROP COLUMN field_confidence,
      DROP COLUMN fields`);
    await queryRunner.query(`DROP TYPE opportunity_field_source`);
  }
}
