import { createHash } from 'node:crypto';
import type { Clock } from '../../../../shared/application/clock.port.js';
import { limaDate } from '../../domain/opportunity.js';
import { passageText } from '../../domain/semantic-search.js';
import type { EmbeddingPort } from '../ports/embedding.port.js';
import type {
  EmbeddingCandidate,
  OpportunityEmbeddingRepositoryPort,
} from '../ports/opportunity-embedding.repository.port.js';

/** Passages per call to the model: bounds the memory of one batch. */
const BATCH_SIZE = 16;

export interface EmbeddingRefreshReport {
  embedded: number;
  unchanged: number;
}

function hashOf(passage: string): string {
  return createHash('sha256').update(passage).digest('hex');
}

/**
 * Job of the semantic search: computes, outside the volunteer's request, the
 * vector of every visible opportunity whose text or model changed. Running it
 * again without changes writes nothing.
 */
export class RefreshOpportunityEmbeddings {
  constructor(
    private readonly repository: OpportunityEmbeddingRepositoryPort,
    private readonly embeddings: EmbeddingPort,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<EmbeddingRefreshReport> {
    const modelVersion = this.embeddings.modelVersion;
    const candidates = await this.repository.visibleCandidates(
      limaDate(this.clock.now()),
    );
    const pending: { candidate: EmbeddingCandidate; passage: string; hash: string }[] = [];
    for (const candidate of candidates) {
      const passage = passageText(candidate);
      const hash = hashOf(passage);
      if (candidate.contentHash === hash && candidate.modelVersion === modelVersion) continue;
      pending.push({ candidate, passage, hash });
    }
    for (let start = 0; start < pending.length; start += BATCH_SIZE) {
      const batch = pending.slice(start, start + BATCH_SIZE);
      const vectors = await this.embeddings.embed(batch.map((item) => item.passage));
      if (vectors.length !== batch.length) {
        throw new Error(`The model returned ${vectors.length} vectors for ${batch.length} passages`);
      }
      const embeddedAt = this.clock.now();
      await this.repository.save(
        batch.map((item, index) => ({
          opportunityId: item.candidate.id,
          vector: vectors[index],
          contentHash: item.hash,
          modelVersion,
          embeddedAt,
        })),
      );
    }
    return { embedded: pending.length, unchanged: candidates.length - pending.length };
  }
}
