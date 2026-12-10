import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Semantic search (openspec add-busqueda-semantica): one vector of meaning
 * per opportunity, from `multilingual-e5-small` (384 dimensions), in its own
 * table so a new model is a new `model_version` and the catalog is untouched.
 * Without an ANN index: with hundreds of opportunities an exact scan costs
 * milliseconds; add HNSW when the catalog reaches thousands.
 * The extension stays installed on revert, like cube and earthdistance.
 */
export class AddOpportunityEmbeddings1792160000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS vector`);
    await queryRunner.query(`CREATE TABLE opportunity_embeddings (
      opportunity_id uuid PRIMARY KEY REFERENCES opportunities(id) ON DELETE CASCADE,
      embedding vector(384) NOT NULL,
      content_hash char(64) NOT NULL,
      model_version varchar(80) NOT NULL,
      embedded_at timestamptz NOT NULL
    )`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE opportunity_embeddings`);
  }
}
