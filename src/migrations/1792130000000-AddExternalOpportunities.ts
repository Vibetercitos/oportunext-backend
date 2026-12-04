import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * ADR-023: one catalog for every kind of opportunity. `native` rows keep the
 * current rules (an organization and its manager); `external` rows come from
 * official sources through the ingestion module and link to the official call.
 */
export class AddExternalOpportunities1792130000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE opportunities
      ADD COLUMN origin varchar(10) NOT NULL DEFAULT 'native',
      ADD COLUMN type varchar(20) NOT NULL DEFAULT 'volunteering',
      ADD COLUMN institution_name varchar(200),
      ADD COLUMN official_url varchar(500),
      ADD COLUMN funding varchar(10),
      ADD COLUMN destination_country varchar(80),
      ADD COLUMN study_levels jsonb NOT NULL DEFAULT '[]',
      ADD COLUMN eligibility varchar(300),
      ADD COLUMN source varchar(40),
      ADD COLUMN source_key varchar(200),
      ADD COLUMN last_checked_at timestamptz`);
    await queryRunner.query(`ALTER TABLE opportunities
      ALTER COLUMN organization_id DROP NOT NULL,
      ALTER COLUMN created_by DROP NOT NULL`);
    await queryRunner.query(`ALTER TABLE opportunities
      ADD CONSTRAINT opportunities_origin_check CHECK (origin IN ('native', 'external')),
      ADD CONSTRAINT opportunities_type_check CHECK (type IN ('volunteering', 'scholarship', 'fellowship',
        'internship', 'summer_school', 'exchange', 'research', 'event', 'competition', 'leadership')),
      ADD CONSTRAINT opportunities_funding_check CHECK (funding IS NULL OR funding IN ('full', 'partial', 'none')),
      ADD CONSTRAINT opportunities_native_owner_check CHECK (origin = 'external' OR
        (organization_id IS NOT NULL AND created_by IS NOT NULL)),
      ADD CONSTRAINT opportunities_external_fields_check CHECK (origin = 'native' OR
        (organization_id IS NULL AND institution_name IS NOT NULL AND official_url IS NOT NULL
         AND source IS NOT NULL AND source_key IS NOT NULL))`);
    await queryRunner.query(`CREATE UNIQUE INDEX opportunities_source_key
      ON opportunities (source, source_key) WHERE source IS NOT NULL`);
    await queryRunner.query('CREATE INDEX opportunities_type ON opportunities (type)');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM opportunities WHERE origin = 'external'`);
    await queryRunner.query('DROP INDEX opportunities_type');
    await queryRunner.query('DROP INDEX opportunities_source_key');
    await queryRunner.query(`ALTER TABLE opportunities
      DROP CONSTRAINT opportunities_external_fields_check,
      DROP CONSTRAINT opportunities_native_owner_check,
      DROP CONSTRAINT opportunities_funding_check,
      DROP CONSTRAINT opportunities_type_check,
      DROP CONSTRAINT opportunities_origin_check`);
    await queryRunner.query(`ALTER TABLE opportunities
      ALTER COLUMN organization_id SET NOT NULL,
      ALTER COLUMN created_by SET NOT NULL`);
    await queryRunner.query(`ALTER TABLE opportunities
      DROP COLUMN last_checked_at, DROP COLUMN source_key, DROP COLUMN source,
      DROP COLUMN eligibility, DROP COLUMN study_levels, DROP COLUMN destination_country,
      DROP COLUMN funding, DROP COLUMN official_url, DROP COLUMN institution_name,
      DROP COLUMN type, DROP COLUMN origin`);
  }
}
