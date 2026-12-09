import type { PassageSource } from '../../domain/semantic-search.js';

/** A visible opportunity with what is stored about its vector, if any. */
export interface EmbeddingCandidate extends PassageSource {
  id: string;
  /** Hash of the passage the stored vector was computed from. */
  contentHash: string | null;
  modelVersion: string | null;
}

export interface OpportunityEmbedding {
  opportunityId: string;
  vector: number[];
  contentHash: string;
  modelVersion: string;
  embeddedAt: Date;
}

/** Vectors of the opportunities, in their own table (`opportunity_embeddings`). */
export abstract class OpportunityEmbeddingRepositoryPort {
  /** Opportunities visible to volunteers on that Lima date. */
  abstract visibleCandidates(today: string): Promise<EmbeddingCandidate[]>;

  /** Inserts or replaces the vector of each opportunity. */
  abstract save(embeddings: OpportunityEmbedding[]): Promise<void>;
}
