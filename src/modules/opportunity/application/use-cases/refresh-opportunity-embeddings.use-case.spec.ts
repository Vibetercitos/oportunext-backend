import { describe, expect, it } from 'vitest';
import {
  type EmbeddingCandidate,
  type OpportunityEmbedding,
  OpportunityEmbeddingRepositoryPort,
} from '../ports/opportunity-embedding.repository.port.js';
import { FakeEmbedder, FixedClock } from '../testing/in-memory-adapters.js';
import { RefreshOpportunityEmbeddings } from './refresh-opportunity-embeddings.use-case.js';

class InMemoryEmbeddings extends OpportunityEmbeddingRepositoryPort {
  today: string | null = null;
  saved: OpportunityEmbedding[] = [];

  constructor(public candidates: EmbeddingCandidate[]) {
    super();
  }

  async visibleCandidates(today: string): Promise<EmbeddingCandidate[]> {
    this.today = today;
    return this.candidates.map((candidate) => {
      const stored = this.saved.findLast((e) => e.opportunityId === candidate.id);
      return stored
        ? { ...candidate, contentHash: stored.contentHash, modelVersion: stored.modelVersion }
        : candidate;
    });
  }

  async save(embeddings: OpportunityEmbedding[]): Promise<void> {
    this.saved.push(...embeddings);
  }
}

const candidate = (id: string, title: string): EmbeddingCandidate => ({
  id,
  title,
  category: 'education',
  skills: [],
  description: null,
  contentHash: null,
  modelVersion: null,
});

function setup(candidates: EmbeddingCandidate[]) {
  const repository = new InMemoryEmbeddings(candidates);
  const embedder = new FakeEmbedder();
  const clock = new FixedClock(new Date('2026-12-10T03:00:00Z'));
  return {
    repository,
    embedder,
    refresh: new RefreshOpportunityEmbeddings(repository, embedder, clock),
  };
}

describe('Vectores de las convocatorias', () => {
  it('Convocatoria nueva: la vectoriza con el prefijo passage y la guarda con su hash y modelo', async () => {
    const { repository, embedder, refresh } = setup([candidate('o1', 'Mentoría escolar')]);

    const report = await refresh.execute();

    expect(repository.today).toBe('2026-12-09');
    expect(embedder.texts).toEqual([['passage: Mentoría escolar. Educación']]);
    expect(report).toEqual({ embedded: 1, unchanged: 0 });
    expect(repository.saved).toEqual([
      {
        opportunityId: 'o1',
        vector: [1, 0, 0],
        contentHash: expect.stringMatching(/^[0-9a-f]{64}$/),
        modelVersion: 'fake-v1',
        embeddedAt: new Date('2026-12-10T03:00:00Z'),
      },
    ]);
  });

  it('Corrida sin cambios: no recalcula ni escribe nada', async () => {
    const { repository, embedder, refresh } = setup([candidate('o1', 'Mentoría escolar')]);
    await refresh.execute();

    const report = await refresh.execute();

    expect(report).toEqual({ embedded: 0, unchanged: 1 });
    expect(embedder.texts).toHaveLength(1);
    expect(repository.saved).toHaveLength(1);
  });

  it('recalcula si cambió el texto o el modelo', async () => {
    const { repository, refresh } = setup([candidate('o1', 'Mentoría escolar')]);
    await refresh.execute();
    repository.candidates = [candidate('o1', 'Mentoría escolar en Comas')];
    expect(await refresh.execute()).toEqual({ embedded: 1, unchanged: 0 });

    repository.saved = repository.saved.map((e) => ({ ...e, modelVersion: 'old' }));
    expect(await refresh.execute()).toEqual({ embedded: 1, unchanged: 0 });
  });

  it('envía al modelo un texto por llamada, como la consulta', async () => {
    const many = Array.from({ length: 10 }, (_, i) => candidate(`o${i}`, `Convocatoria ${i}`));
    const { repository, embedder, refresh } = setup(many);

    await refresh.execute();

    expect(embedder.texts.map((batch) => batch.length)).toEqual(Array.from({ length: 10 }, () => 1));
    expect(repository.saved.map((e) => e.opportunityId)).toEqual(many.map((c) => c.id));
  });

  it('deja pasar a otras tareas entre un lote y el siguiente', async () => {
    const many = Array.from({ length: 3 }, (_, i) => candidate(`o${i}`, `Convocatoria ${i}`));
    const { embedder, refresh } = setup(many);
    const seenBetweenBatches: number[] = [];
    // A timer queued now runs only if the job yields after the first batch.
    setTimeout(() => seenBetweenBatches.push(embedder.texts.length), 0);

    await refresh.execute();

    expect(seenBetweenBatches).toEqual([1]);
  });

  it('si el modelo falla, no guarda ese lote y propaga el error', async () => {
    const repository = new InMemoryEmbeddings([candidate('o1', 'A')]);
    const refresh = new RefreshOpportunityEmbeddings(
      repository,
      new FakeEmbedder(() => Promise.reject(new Error('model failed'))),
      new FixedClock(),
    );

    await expect(refresh.execute()).rejects.toThrow('model failed');
    expect(repository.saved).toEqual([]);
  });

  it('si el modelo devuelve menos vectores que textos, falla con un mensaje claro y no guarda', async () => {
    const repository = new InMemoryEmbeddings([candidate('o1', 'A')]);
    const refresh = new RefreshOpportunityEmbeddings(
      repository,
      new FakeEmbedder(() => Promise.resolve([])),
      new FixedClock(),
    );

    await expect(refresh.execute()).rejects.toThrow('returned 0 vectors for 1 passages');
    expect(repository.saved).toEqual([]);
  });
});
