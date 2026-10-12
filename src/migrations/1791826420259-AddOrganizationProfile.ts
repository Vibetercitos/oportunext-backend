import { MigrationInterface, QueryRunner } from "typeorm";

export class AddOrganizationProfile1791826420259 implements MigrationInterface {
    name = 'AddOrganizationProfile1791826420259'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "organizations" ADD "description" character varying(1000)`);
        await queryRunner.query(`ALTER TABLE "organizations" ADD "category" character varying(60)`);
        await queryRunner.query(`ALTER TABLE "organizations" ADD "department" character varying(80)`);
        await queryRunner.query(`ALTER TABLE "organizations" ADD "province" character varying(80)`);
        await queryRunner.query(`ALTER TABLE "organizations" ADD "district" character varying(80)`);
        await queryRunner.query(`ALTER TABLE "organizations" ADD "logo_key" character varying(300)`);
        await queryRunner.query(`ALTER TABLE "organizations" ADD "gallery_keys" jsonb NOT NULL DEFAULT '[]'`);
        await queryRunner.query(`ALTER TABLE "organizations" ADD "social_links" jsonb NOT NULL DEFAULT '[]'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "organizations" DROP COLUMN "social_links"`);
        await queryRunner.query(`ALTER TABLE "organizations" DROP COLUMN "gallery_keys"`);
        await queryRunner.query(`ALTER TABLE "organizations" DROP COLUMN "logo_key"`);
        await queryRunner.query(`ALTER TABLE "organizations" DROP COLUMN "district"`);
        await queryRunner.query(`ALTER TABLE "organizations" DROP COLUMN "province"`);
        await queryRunner.query(`ALTER TABLE "organizations" DROP COLUMN "department"`);
        await queryRunner.query(`ALTER TABLE "organizations" DROP COLUMN "category"`);
        await queryRunner.query(`ALTER TABLE "organizations" DROP COLUMN "description"`);
    }

}
