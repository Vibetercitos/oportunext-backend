import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { currentEntityManager } from '../../../../../shared/infrastructure/typeorm-transaction-manager.js';
import {
  type EmbeddingCandidate,
  type OpportunityEmbedding,
  OpportunityEmbeddingRepositoryPort,
} from '../../../application/ports/opportunity-embedding.repository.port.js';
import type { OpportunityCategory } from '../../../domain/opportunity.js';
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
 * Same visibility as TypeOrmOpportunitySearch: published, not past its end
 * date (external ones without a deadline stay) and, if native, of an active
 * organization. Read-only JOIN to `organizations`.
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
    const rows: CandidateRow[] = await this.manager.query(
      `SELECT o.id, o.title, o.category, o.skills, o.description,
              e.content_hash, e.model_version
         FROM opportunities o
         LEFT JOIN organizations org ON org.id = o.organization_id
         LEFT JOIN opportunity_embeddings e ON e.opportunity_id = o.id
        WHERE o.status = 'published'
          AND (o.end_date >= $1 OR (o.origin = 'external' AND o.end_date IS NULL))
          AND (o.origin = 'external' OR org.is_active = true)
        ORDER BY o.id`,
      [today],
    );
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
