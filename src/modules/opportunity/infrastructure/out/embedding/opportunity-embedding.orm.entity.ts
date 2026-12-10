import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Table of AddOpportunityEmbeddings; written only by TypeOrmOpportunityEmbeddings. */
@Entity('opportunity_embeddings')
export class OpportunityEmbeddingOrmEntity {
  @PrimaryColumn({ name: 'opportunity_id', type: 'uuid' })
  opportunityId!: string;

  @Column({ type: 'vector', length: 384 })
  embedding!: string;

  @Column({ name: 'content_hash', type: 'char', length: 64 })
  contentHash!: string;

  @Column({ name: 'model_version', type: 'varchar', length: 80 })
  modelVersion!: string;

  @Column({ name: 'embedded_at', type: 'timestamptz' })
  embeddedAt!: Date;
}
