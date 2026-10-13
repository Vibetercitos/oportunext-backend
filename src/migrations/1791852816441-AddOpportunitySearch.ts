import { MigrationInterface, QueryRunner } from 'typeorm';

/** Must match SEARCH_VECTOR_EXPRESSION in opportunity.orm.entity.ts. */
const SEARCH_VECTOR = `to_tsvector('spanish'::regconfig, translate(lower(coalesce("title", '') || ' ' || coalesce("description", '') || ' ' || coalesce("skills"::text, '')), 'áéíóúüñ', 'aeiouun'))`;

/**
 * Search of `convocatorias/busqueda`:
 * - Spanish full text over title, description and skills, lowercase and
 *   without accents, as a generated column with a GIN index. TypeORM reads
 *   generated columns from `typeorm_metadata`, created here if missing (the
 *   row uses `current_database()`, which differs between environments).
 * - GIN index on the time slots ("Cuándo" filter).
 * - Distances with `cube` + `earthdistance` (ADR-015) and a GiST index on the
 *   point of in-person and hybrid opportunities.
 * The extensions stay installed on revert: nothing else depends on them.
 */
export class AddOpportunitySearch1791852816441 implements MigrationInterface {
  name = 'AddOpportunitySearch1791852816441';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS cube`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS earthdistance`);
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "typeorm_metadata" ("type" character varying NOT NULL, "database" character varying, "schema" character varying, "table" character varying, "name" character varying, "value" text)`,
    );
    await queryRunner.query(
      `ALTER TABLE "opportunities" ADD "search_vector" tsvector GENERATED ALWAYS AS (${SEARCH_VECTOR}) STORED NOT NULL`,
    );
    await queryRunner.query(
      `INSERT INTO "typeorm_metadata"("database", "schema", "table", "type", "name", "value") VALUES (current_database(), current_schema(), 'opportunities', 'GENERATED_COLUMN', 'search_vector', $1)`,
      [SEARCH_VECTOR],
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_opportunities_search_vector" ON "opportunities" USING GIN ("search_vector")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_opportunities_time_slots" ON "opportunities" USING GIN ("time_slots")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_opportunities_earth" ON "opportunities" USING GIST (ll_to_earth("latitude"::float8, "longitude"::float8)) WHERE "latitude" IS NOT NULL AND "longitude" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_opportunities_earth"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_opportunities_time_slots"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_opportunities_search_vector"`,
    );
    await queryRunner.query(
      `DELETE FROM "typeorm_metadata" WHERE "type" = 'GENERATED_COLUMN' AND "table" = 'opportunities' AND "name" = 'search_vector'`,
    );
    await queryRunner.query(
      `ALTER TABLE "opportunities" DROP COLUMN "search_vector"`,
    );
  }
}
