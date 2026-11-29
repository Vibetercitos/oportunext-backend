import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Same translation as `toCause` (src/shared/domain/cause.ts): catalog codes
 * stay, legacy Spanish codes are translated, anything else becomes NULL.
 * `translate` removes the accents the way `unaccent` would.
 */
const TO_CAUSE = (column: string) => `CASE regexp_replace(translate(lower(trim(${column})), 'áéíóúü', 'aeiouu'), '[\\s-]+', '_', 'g')
  WHEN 'education' THEN 'education' WHEN 'educacion' THEN 'education'
  WHEN 'environment' THEN 'environment' WHEN 'medio_ambiente' THEN 'environment' WHEN 'ambiente' THEN 'environment'
  WHEN 'health' THEN 'health' WHEN 'salud' THEN 'health'
  WHEN 'culture' THEN 'culture' WHEN 'cultura' THEN 'culture'
  WHEN 'animals' THEN 'animals' WHEN 'animales' THEN 'animals'
  WHEN 'food' THEN 'food' WHEN 'alimentacion' THEN 'food'
END`;

/**
 * One catalog of causes for interests, organizations and opportunities. Values
 * that match no cause are dropped and counted in the migration log.
 */
export class UnifyCauses1792110000000 implements MigrationInterface {
  name = 'UnifyCauses1792110000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    const [dropped] = (await queryRunner.query(`SELECT
        (SELECT COUNT(*) FROM profiles p, jsonb_array_elements_text(p.interests) v WHERE ${TO_CAUSE('v')} IS NULL)::int AS interests,
        (SELECT COUNT(*) FROM organizations o WHERE o.category IS NOT NULL AND ${TO_CAUSE('o.category')} IS NULL)::int AS categories`)) as {
      interests: number;
      categories: number;
    }[];
    if (dropped.interests || dropped.categories) {
      console.warn(
        `UnifyCauses: dropping ${dropped.interests} profile interests and ${dropped.categories} organization categories that match no cause`,
      );
    }

    // Keeps the order of the first appearance of each cause.
    await queryRunner.query(`UPDATE profiles p SET interests = COALESCE((
        SELECT jsonb_agg(cause ORDER BY first_position) FROM (
          SELECT ${TO_CAUSE('v.value')} AS cause, MIN(v.position) AS first_position
          FROM jsonb_array_elements_text(p.interests) WITH ORDINALITY AS v(value, position)
          GROUP BY 1
        ) causes WHERE cause IS NOT NULL
      ), '[]'::jsonb)
      WHERE jsonb_array_length(p.interests) > 0`);

    await queryRunner.query(`ALTER TABLE "organizations" ADD COLUMN "causes" jsonb NOT NULL DEFAULT '[]'`);
    await queryRunner.query(`UPDATE organizations o
      SET causes = jsonb_build_array(${TO_CAUSE('o.category')}), category = ${TO_CAUSE('o.category')}
      WHERE ${TO_CAUSE('o.category')} IS NOT NULL`);
    await queryRunner.query(`UPDATE organizations o SET category = NULL
      WHERE o.category IS NOT NULL AND ${TO_CAUSE('o.category')} IS NULL`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const TO_LEGACY = (column: string) => `CASE ${column}
      WHEN 'education' THEN 'educacion' WHEN 'environment' THEN 'medio_ambiente' WHEN 'health' THEN 'salud'
      WHEN 'culture' THEN 'cultura' WHEN 'animals' THEN 'animales' WHEN 'food' THEN 'alimentacion' ELSE ${column} END`;
    await queryRunner.query(`UPDATE profiles p SET interests = (
        SELECT COALESCE(jsonb_agg(${TO_LEGACY('v.value')} ORDER BY v.position), '[]'::jsonb)
        FROM jsonb_array_elements_text(p.interests) WITH ORDINALITY AS v(value, position)
      ) WHERE jsonb_array_length(p.interests) > 0`);
    await queryRunner.query(`UPDATE organizations o SET category = ${TO_LEGACY('o.category')} WHERE o.category IS NOT NULL`);
    await queryRunner.query(`ALTER TABLE "organizations" DROP COLUMN "causes"`);
  }
}
