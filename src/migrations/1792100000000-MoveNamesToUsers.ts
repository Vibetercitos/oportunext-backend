import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Names belong to the account, so managers and volunteers without a profile
 * have one too. Profiles keep a copy until the contraction change, so a
 * rollback still finds the names where the previous code reads them.
 */
export class MoveNamesToUsers1792100000000 implements MigrationInterface {
  name = 'MoveNamesToUsers1792100000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users"
      ADD COLUMN "first_name" character varying(80),
      ADD COLUMN "last_name" character varying(80)`);
    await queryRunner.query(`UPDATE "users" u
      SET "first_name" = p."first_name", "last_name" = p."last_name"
      FROM "profiles" p WHERE p."user_id" = u."id"`);
    await queryRunner.query(`ALTER TABLE "profiles"
      ALTER COLUMN "first_name" DROP NOT NULL,
      ALTER COLUMN "last_name" DROP NOT NULL`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE "profiles" p
      SET "first_name" = COALESCE(p."first_name", u."first_name", ''),
          "last_name" = COALESCE(p."last_name", u."last_name", '')
      FROM "users" u WHERE u."id" = p."user_id"`);
    await queryRunner.query(`ALTER TABLE "profiles"
      ALTER COLUMN "first_name" SET NOT NULL,
      ALTER COLUMN "last_name" SET NOT NULL`);
    await queryRunner.query(`ALTER TABLE "users"
      DROP COLUMN "last_name",
      DROP COLUMN "first_name"`);
  }
}
