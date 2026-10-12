import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Opportunities of `convocatorias/publicacion`: tables `opportunities`,
 * `opportunity_images` and `geocoding_cache` (Nominatim answers). The closed
 * status is derived from `end_date`, so it is not an enum value.
 */
export class AddOpportunities1791844059424 implements MigrationInterface {
  name = 'AddOpportunities1791844059424';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "geocoding_cache" ("query_hash" character(64) NOT NULL, "query" character varying(500) NOT NULL, "latitude" numeric(9,6), "longitude" numeric(9,6), "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_geocoding_cache" PRIMARY KEY ("query_hash"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."opportunity_status" AS ENUM('draft', 'published', 'removed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."opportunity_category" AS ENUM('education', 'environment', 'health', 'culture', 'animals', 'food')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."opportunity_modality" AS ENUM('in_person', 'hybrid', 'remote')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."opportunity_removal_origin" AS ENUM('report', 'admin')`,
    );
    await queryRunner.query(
      `CREATE TABLE "opportunities" ("id" uuid NOT NULL, "organization_id" uuid NOT NULL, "created_by" uuid NOT NULL, "status" "public"."opportunity_status" NOT NULL, "title" character varying(120) NOT NULL, "description" character varying(5000), "requirements" character varying(2000), "category" "public"."opportunity_category", "skills" jsonb NOT NULL DEFAULT '[]', "modality" "public"."opportunity_modality", "schedule" character varying(120), "start_date" date, "end_date" date, "slots" smallint, "district_code" character(6), "address" character varying(200), "latitude" numeric(9,6), "longitude" numeric(9,6), "removal_reason" character varying(500), "removal_origin" "public"."opportunity_removal_origin", "removed_by" uuid, "removed_at" TIMESTAMP WITH TIME ZONE, "published_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_opportunities" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_opportunities_status_end_date" ON "opportunities"  ("status", "end_date") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_opportunities_organization_created" ON "opportunities"  ("organization_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."opportunity_image_kind" AS ENUM('cover', 'gallery')`,
    );
    await queryRunner.query(
      `CREATE TABLE "opportunity_images" ("id" uuid NOT NULL, "opportunity_id" uuid NOT NULL, "kind" "public"."opportunity_image_kind" NOT NULL, "public_id" character varying(255) NOT NULL, "position" smallint NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_opportunity_images" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_opportunity_images_opportunity" ON "opportunity_images"  ("opportunity_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_opportunity_images_cover" ON "opportunity_images"  ("opportunity_id") WHERE "kind" = 'cover'`,
    );
    await queryRunner.query(
      `ALTER TABLE "opportunities" ADD CONSTRAINT "FK_opportunities_organization" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "opportunities" ADD CONSTRAINT "FK_opportunities_district" FOREIGN KEY ("district_code") REFERENCES "location_districts"("code") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "opportunity_images" ADD CONSTRAINT "FK_opportunity_images_opportunity" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "opportunity_images" DROP CONSTRAINT "FK_opportunity_images_opportunity"`,
    );
    await queryRunner.query(
      `ALTER TABLE "opportunities" DROP CONSTRAINT "FK_opportunities_district"`,
    );
    await queryRunner.query(
      `ALTER TABLE "opportunities" DROP CONSTRAINT "FK_opportunities_organization"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_opportunity_images_cover"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_opportunity_images_opportunity"`,
    );
    await queryRunner.query(`DROP TABLE "opportunity_images"`);
    await queryRunner.query(`DROP TYPE "public"."opportunity_image_kind"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_opportunities_organization_created"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_opportunities_status_end_date"`,
    );
    await queryRunner.query(`DROP TABLE "opportunities"`);
    await queryRunner.query(`DROP TYPE "public"."opportunity_removal_origin"`);
    await queryRunner.query(`DROP TYPE "public"."opportunity_modality"`);
    await queryRunner.query(`DROP TYPE "public"."opportunity_category"`);
    await queryRunner.query(`DROP TYPE "public"."opportunity_status"`);
    await queryRunner.query(`DROP TABLE "geocoding_cache"`);
  }
}
