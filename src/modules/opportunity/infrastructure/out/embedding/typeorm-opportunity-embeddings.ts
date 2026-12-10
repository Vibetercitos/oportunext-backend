import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import {
  type EmbeddingCandidate,
  type OpportunityEmbedding,
  OpportunityEmbeddingRepositoryPort,
} from '../../../application/ports/opportunity-embedding.repository.port.js';
import type { OpportunityCategory } from '../../../domain/opportunity.js';
import { OpportunityOrmEntity } from '../persistence/opportunity.orm.entity.js';
import { whereVisible } from '../persistence/opportunity-visibility.js';
import { OpportunityEmbeddingOrmEntity } from './opportunity-embedding.orm.entity.js';
import { toVectorLiteral } from './pgvector.js';

interface CandidateRow {
  id: string;
  title: string;
  category: OpportunityCategory | null;
  skills: string[];
  description: string | null;
  content_hash: string | null;
  model_version: string | null;
}

/**
 * Candidates are the visible opportunities, by the same rule as the search
 * (`whereVisible`). Read-only JOIN to `organizations`, only to apply it.
 */
@Injectable()
export class TypeOrmOpportunityEmbeddings extends OpportunityEmbeddingRepositoryPort {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  private get manager() {
    return currentEntityManager(this.dataSource);
  }

  async visibleCandidates(today: string): Promise<EmbeddingCandidate[]> {
    const builder = this.manager
      .getRepository(OpportunityOrmEntity)
      .createQueryBuilder('o')
      .leftJoin('o.organization', 'org')
      .leftJoin(OpportunityEmbeddingOrmEntity, 'e', 'e.opportunity_id = o.id')
      .select([
        'o.id AS id',
        'o.title AS title',
        'o.category AS category',
        'o.skills AS skills',
        'o.description AS description',
        'e.content_hash AS content_hash',
        'e.model_version AS model_version',
      ])
      .orderBy('o.id', 'ASC');
    const rows = await whereVisible(builder, today).getRawMany<CandidateRow>();
    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      category: row.category,
      skills: row.skills,
      description: row.description,
      contentHash: row.content_hash?.trim() ?? null,
      modelVersion: row.model_version,
    }));
  }

  async save(embeddings: OpportunityEmbedding[]): Promise<void> {
    for (const embedding of embeddings) {
      await this.manager.query(
        `INSERT INTO opportunity_embeddings
           (opportunity_id, embedding, content_hash, model_version, embedded_at)
         VALUES ($1, $2::vector, $3, $4, $5)
         ON CONFLICT (opportunity_id) DO UPDATE SET
           embedding = EXCLUDED.embedding,
           content_hash = EXCLUDED.content_hash,
           model_version = EXCLUDED.model_version,
           embedded_at = EXCLUDED.embedded_at`,
        [
          embedding.opportunityId,
          toVectorLiteral(embedding.vector),
          embedding.contentHash,
          embedding.modelVersion,
          embedding.embeddedAt,
        ],
      );
    }
  }
}
