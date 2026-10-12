import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProfiles1791793997262 implements MigrationInterface {
  name = 'AddProfiles1791793997262';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "profiles" ("id" uuid NOT NULL, "user_id" uuid NOT NULL, "first_name" character varying(80) NOT NULL, "last_name" character varying(80) NOT NULL, "document_type" character varying(30) NOT NULL, "document_number" character varying(20) NOT NULL, "birth_date" date, "department" character varying(80), "province" character varying(80), "district" character varying(80), "profile_photo_key" character varying(300), "banner_photo_key" character varying(300), "gallery_photo_keys" jsonb NOT NULL DEFAULT '[]', "skills" jsonb NOT NULL DEFAULT '[]', "interests" jsonb NOT NULL DEFAULT '[]', "experience" character varying(2000), "bio" character varying(500), "availability" character varying(40), "cv_key" character varying(300), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_8e520eb4da7dc01d0e190447c8e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_profiles_user_id" ON "profiles" ("user_id")`,
    );
    await queryRunner.query(
      `ALTER TABLE "profiles" ADD CONSTRAINT "FK_profiles_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "profiles" DROP CONSTRAINT "FK_profiles_user_id"`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_profiles_user_id"`);
    await queryRunner.query(`DROP TABLE "profiles"`);
  }
}
