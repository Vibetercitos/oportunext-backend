import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Time slots of an opportunity ("Cuándo" filter of the search): mornings,
 * afternoons or evenings on weekdays, and weekends. Required to publish.
 */
export class AddOpportunityTimeSlots1791852439294 implements MigrationInterface {
  name = 'AddOpportunityTimeSlots1791852439294';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."opportunity_time_slot" AS ENUM('weekday_mornings', 'weekday_afternoons', 'weekday_evenings', 'weekends')`,
    );
    await queryRunner.query(
      `ALTER TABLE "opportunities" ADD "time_slots" "public"."opportunity_time_slot" array NOT NULL DEFAULT '{}'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "opportunities" DROP COLUMN "time_slots"`,
    );
    await queryRunner.query(`DROP TYPE "public"."opportunity_time_slot"`);
  }
}
