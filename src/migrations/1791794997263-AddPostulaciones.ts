import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPostulaciones1791794997263 implements MigrationInterface {
  name = 'AddPostulaciones1791794997263';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "postulaciones" (
        "id" uuid NOT NULL,
        "convocatoria_id" uuid NOT NULL,
        "voluntario_id" uuid NOT NULL,
        "status" character varying(30) NOT NULL,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_postulaciones_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_postulaciones_opportunity_volunteer"
      ON "postulaciones" ("convocatoria_id", "voluntario_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."UQ_postulaciones_opportunity_volunteer"`,
    );
    await queryRunner.query(`DROP TABLE "postulaciones"`);
  }
}
