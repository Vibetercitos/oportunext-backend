import { describe, expect, it, vi } from 'vitest';
import { type Extractor, TransformersEmbedder } from './transformers-embedder.js';

/** Extractor whose calls stay pending until `release` is called. */
function blockingExtractor() {
  const pending: (() => void)[] = [];
  let calls = 0;
  const extractor: Extractor = (texts) => {
    calls++;
    return new Promise((resolve) => {
      pending.push(() => resolve({ tolist: () => texts.map(() => [1, 0]) }));
    });
  };
  return {
    extractor,
    calls: () => calls,
    release: () => pending.shift()?.(),
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('TransformersEmbedder', () => {
  it('corre una inferencia a la vez y rechaza al momento cuando la cola está llena', async () => {
    const model = blockingExtractor();
    const embedder = new TransformersEmbedder({ load: () => Promise.resolve(model.extractor) });

    const running = [1, 2, 3, 4, 5].map((i) => embedder.embed([`q${i}`]));
    await flush();
    expect(model.calls()).toBe(1);

    await expect(embedder.embed(['q6'])).rejects.toThrow('Embedding queue is full');

    for (let i = 0; i < 5; i++) {
      model.release();
      await flush();
    }
    await expect(Promise.all(running)).resolves.toHaveLength(5);
    expect(model.calls()).toBe(5);
  });

  it('reutiliza el vector de una consulta repetida sin volver al modelo', async () => {
    const extractor = vi.fn<Extractor>((texts) =>
      Promise.resolve({ tolist: () => texts.map(() => [0.6, 0.8]) }),
    );
    const embedder = new TransformersEmbedder({ load: () => Promise.resolve(extractor) });

    await embedder.embed(['query: becas']);
    expect(await embedder.embed(['query: becas'])).toEqual([[0.6, 0.8]]);
    expect(extractor).toHaveBeenCalledTimes(1);
  });

  it('si el modelo no carga, no lo reintenta hasta pasados 5 minutos', async () => {
    let now = 0;
    const load = vi.fn(() => Promise.reject(new Error('missing model')));
    const embedder = new TransformersEmbedder({ load, now: () => now });

    await expect(embedder.embed(['a'])).rejects.toThrow('missing model');
    await expect(embedder.embed(['b'])).rejects.toThrow('failed to load recently');
    expect(load).toHaveBeenCalledTimes(1);

    now = 5 * 60_000;
    await expect(embedder.embed(['c'])).rejects.toThrow('missing model');
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('el modelo fija su revisión en la versión de los vectores', () => {
    expect(new TransformersEmbedder().modelVersion).toBe('multilingual-e5-small-q8@761b726-single');
  });

  it('cuenta las consultas que vuelven a solo palabras: tardías, rechazadas o fallidas', async () => {
    let clock = 0;
    const reports: unknown[] = [];
    const model = blockingExtractor();
    const embedder = new TransformersEmbedder({
      load: () => Promise.resolve(model.extractor),
      now: () => clock,
      report: (stats) => reports.push(stats),
    });

    // Five queries take the model and the queue; the sixth is rejected.
    const running = [1, 2, 3, 4, 5].map((i) => embedder.embed([`query: q${i}`]));
    await flush();
    await expect(embedder.embed(['query: q6'])).rejects.toThrow('Embedding queue is full');
    model.release();
    await flush();
    clock = 2000; // the other four finish after the search stopped waiting
    for (let i = 0; i < 4; i++) {
      model.release();
      await flush();
    }
    await Promise.all(running);
    await embedder.embed(['query: q1']); // cached
    const passage = embedder.embed(['passage: not a search']);
    await flush();
    model.release();
    await passage;

    embedder.reportQueries();

    expect(reports).toEqual([
      { cached: 1, computed: 1, late: 4, rejected: 1, failed: 0, maxMs: 2000 },
    ]);
  });
});
