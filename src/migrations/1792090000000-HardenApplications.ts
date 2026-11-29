import type { MigrationInterface, QueryRunner } from 'typeorm';

const STATUSES = ['submitted', 'in_review', 'accepted', 'rejected', 'withdrawn'];

/**
 * Foreign keys and a PostgreSQL enum for `applications`, which until now only
 * the domain protected. Stops instead of deleting if it finds rows that would
 * break the new constraints, so nobody loses an application silently.
 */
export class HardenApplications1792090000000 implements MigrationInterface {
  name = 'HardenApplications1792090000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    const [orphans] = (await queryRunner.query(`SELECT
        COUNT(*) FILTER (WHERE o.id IS NULL)::int AS "withoutOpportunity",
        COUNT(*) FILTER (WHERE u.id IS NULL)::int AS "withoutVolunteer",
        COUNT(*) FILTER (WHERE a.status <> ALL($1::text[]))::int AS "unknownStatus"
      FROM applications a
      LEFT JOIN opportunities o ON o.id = a.opportunity_id
      LEFT JOIN users u ON u.id = a.volunteer_id`, [STATUSES])) as {
      withoutOpportunity: number;
      withoutVolunteer: number;
      unknownStatus: number;
    }[];
    if (orphans.withoutOpportunity || orphans.withoutVolunteer || orphans.unknownStatus) {
      throw new Error(
        `HardenApplications: fix these applications first (no rows were changed): ` +
          `${orphans.withoutOpportunity} without opportunity, ` +
          `${orphans.withoutVolunteer} without volunteer, ` +
          `${orphans.unknownStatus} with an unknown status`,
      );
    }

    await queryRunner.query(
      `CREATE TYPE "public"."application_status" AS ENUM('submitted', 'in_review', 'accepted', 'rejected', 'withdrawn')`,
    );
    await queryRunner.query(
      `ALTER TABLE "applications" ALTER COLUMN "status" TYPE "public"."application_status" USING "status"::"public"."application_status"`,
    );
    await queryRunner.query(
      `ALTER TABLE "applications" ADD CONSTRAINT "FK_applications_opportunity" FOREIGN KEY ("opportunity_id") REFERENCES "opportunities"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "applications" ADD CONSTRAINT "FK_applications_volunteer" FOREIGN KEY ("volunteer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "applications" DROP CONSTRAINT "FK_applications_volunteer"`);
    await queryRunner.query(`ALTER TABLE "applications" DROP CONSTRAINT "FK_applications_opportunity"`);
    await queryRunner.query(
      `ALTER TABLE "applications" ALTER COLUMN "status" TYPE character varying(30) USING "status"::text`,
    );
    await queryRunner.query(`DROP TYPE "public"."application_status"`);
  }
}
