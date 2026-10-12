import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNotificaciones1791795997264 implements MigrationInterface {
  name = 'AddNotificaciones1791795997264';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "notificaciones_enviadas" (
        "id" uuid NOT NULL,
        "idempotency_key" character varying(64) NOT NULL,
        "application_id" uuid NOT NULL,
        "status_notified" character varying(30) NOT NULL,
        "sent_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notificaciones_enviadas_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_notificaciones_enviadas_idempotency_key"
      ON "notificaciones_enviadas" ("idempotency_key")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."UQ_notificaciones_enviadas_idempotency_key"`,
    );
    await queryRunner.query(`DROP TABLE "notificaciones_enviadas"`);
  }
}
