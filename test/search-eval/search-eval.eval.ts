import type { DataSource } from 'typeorm';
import type { SearchCriteria } from '../../src/modules/opportunity/application/ports/opportunity-search.port.js';
import { RefreshOpportunityEmbeddings } from '../../src/modules/opportunity/application/use-cases/refresh-opportunity-embeddings.use-case.js';
import { limaDate } from '../../src/modules/opportunity/domain/opportunity.js';
import {
  queryText,
  SEMANTIC_CANDIDATES,
  SEMANTIC_MIN_SIMILARITY,
} from '../../src/modules/opportunity/domain/semantic-search.js';
import { toVectorLiteral } from '../../src/modules/opportunity/infrastructure/out/embedding/pgvector.js';
import { TransformersEmbedder } from '../../src/modules/opportunity/infrastructure/out/embedding/transformers-embedder.js';
import { TypeOrmOpportunityEmbeddings } from '../../src/modules/opportunity/infrastructure/out/embedding/typeorm-opportunity-embeddings.js';
import { TypeOrmOpportunitySearch } from '../../src/modules/opportunity/infrastructure/out/persistence/typeorm-opportunity.search.js';
import { SystemClock } from '../../src/shared/infrastructure/system-clock.js';
import { createTestDataSource } from '../support/database.js';
import { CATALOG, type EvalQuery, QUERIES } from './dataset.js';

/**
 * Minimum MRR@10 of the fused search (RRF) over the evaluation set, with the
 * real multilingual-e5-small model. Measured and rounded down to 0.05, like
 * MIN_PRECISION_AT_5 of the Matching IA: a change that improves the search
 * raises it in the same commit; one that lowers it fails. Detail:
 * `npm run eval:search`.
 *
 * multilingual-e5-small-q8, threshold 0.82, one text per call to the model
 * (10/12/2026): MRR@10 = 0.940 and Recall@10 = 0.920, against 0.475 and 0.404
 * of the search before this change, which returned nothing for 53% of the
 * searches (all of the `meaning` ones). The first measure (0.960) embedded the
 * 40 queries in one batch, whose padding changes the vectors; a real search
 * embeds one query alone.
 */
const MIN_MRR_AT_10 = 0.9;

const K = 10;
const THRESHOLDS = [0.78, 0.8, 0.82, 0.84, 0.86];

const idOf = (index: number) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`;
const keyById = new Map(CATALOG.map((item, index) => [idOf(index), item.key]));

/** 1 / rank of the first relevant result in the top 10; 0 if none. */
function reciprocalRank(ranked: string[], relevant: string[]): number {
  const index = ranked.slice(0, K).findIndex((key) => relevant.includes(key));
  return index === -1 ? 0 : 1 / (index + 1);
}

function recallAt(ranked: string[], relevant: string[]): number {
  return ranked.slice(0, K).filter((key) => relevant.includes(key)).length / relevant.length;
}

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

describe('Evaluación fuera de línea de la búsqueda semántica (MRR@10)', () => {
  let db: DataSource;
  let search: TypeOrmOpportunitySearch;
  const embedder = new TransformersEmbedder({ cacheDir: process.env.EMBEDDINGS_CACHE_DIR ?? '.cache/models' });
  const vectors = new Map<string, number[]>();
  const today = limaDate(new Date());

  const criteria = (text: string, overrides: Partial<SearchCriteria> = {}): SearchCriteria => ({
    text,
    categories: [],
    modalities: [],
    timeSlots: [],
    from: null,
    to: null,
    area: null,
    includeRemote: false,
    near: null,
    today,
    page: 1,
    pageSize: K,
    ...overrides,
  });

  /** The search before this change: words as a filter, newest first. */
  async function current(query: EvalQuery): Promise<string[]> {
    const rows: { id: string }[] = await db.query(
      `SELECT id FROM opportunities
        WHERE status = 'published'
          AND search_vector @@ websearch_to_tsquery('spanish', translate(lower($1), 'áéíóúüñ', 'aeiouun'))
        ORDER BY CASE WHEN origin = 'native' THEN 0 ELSE 1 END, published_at DESC, id
        LIMIT ${K}`,
      [query.text],
    );
    return rows.map((row) => keyById.get(row.id)!);
  }

  /** Meaning alone: the 10 nearest vectors, without threshold. */
  async function semanticOnly(query: EvalQuery): Promise<string[]> {
    const rows: { opportunity_id: string }[] = await db.query(
      `SELECT opportunity_id FROM opportunity_embeddings
        ORDER BY embedding <=> $1::vector, opportunity_id LIMIT ${K}`,
      [toVectorLiteral(vectors.get(query.text)!)],
    );
    return rows.map((row) => keyById.get(row.opportunity_id)!);
  }

  async function adapter(query: EvalQuery, minSimilarity: number | null): Promise<string[]> {
    const page = await search.search(
      criteria(
        query.text,
        minSimilarity === null
          ? {}
          : {
              semantic: {
                vector: vectors.get(query.text)!,
                modelVersion: embedder.modelVersion,
                candidates: SEMANTIC_CANDIDATES,
                minSimilarity,
              },
            },
      ),
    );
    return page.items.map((item) => keyById.get(item.id)!);
  }

  beforeAll(async () => {
    db = createTestDataSource();
    await db.initialize();
    await db.query('TRUNCATE opportunities CASCADE');
    for (const [index, item] of CATALOG.entries()) {
      await db.query(
        `INSERT INTO opportunities (id, origin, status, type, title, description, category, skills,
           institution_name, official_url, source, source_key, published_at, created_at, updated_at)
         VALUES ($1, 'external', 'published', $2, $3, $4, $5, $6,
           'Evaluación', 'https://example.org/' || $7, 'search-eval', $7, now() - make_interval(mins => $8), now(), now())`,
        [idOf(index), item.type, item.title, item.description, item.category, JSON.stringify(item.skills), item.key, index],
      );
    }
    search = new TypeOrmOpportunitySearch(db);
    await new RefreshOpportunityEmbeddings(new TypeOrmOpportunityEmbeddings(db), embedder, new SystemClock()).execute();
    // One query per call, as in a real search: inside a batch, padding changes the vector.
    const queryVectors: number[][] = [];
    for (const query of QUERIES) {
      queryVectors.push(...(await embedder.embed([queryText(query.text)])));
    }
    QUERIES.forEach((query, index) => vectors.set(query.text, queryVectors[index]));
  });

  afterAll(async () => {
    await db.query('TRUNCATE opportunities CASCADE');
    await db.destroy();
  });

  it('el conjunto tiene unas 40 búsquedas y sus relevantes existen en el catálogo', () => {
    const keys = new Set(CATALOG.map((item) => item.key));
    expect(QUERIES.length).toBeGreaterThanOrEqual(40);
    for (const query of QUERIES) {
      expect(query.relevant.length, query.text).toBeGreaterThan(0);
      for (const key of query.relevant) expect(keys.has(key), `${query.text}: ${key}`).toBe(true);
    }
  });

  it(`la fusión supera a la búsqueda actual y alcanza el MRR@10 mínimo (${MIN_MRR_AT_10})`, async () => {
    const variants: Record<string, (query: EvalQuery) => Promise<string[]>> = {
      'actual (palabras, por fecha)': current,
      'palabras con ts_rank_cd': (query) => adapter(query, null),
      'solo significado': semanticOnly,
      [`fusión RRF (umbral ${SEMANTIC_MIN_SIMILARITY})`]: (query) => adapter(query, SEMANTIC_MIN_SIMILARITY),
    };
    const rankings: Record<string, string[][]> = {};
    for (const [name, run] of Object.entries(variants)) {
      rankings[name] = [];
      for (const query of QUERIES) rankings[name].push(await run(query));
    }
    const summary = (name: string, group?: EvalQuery['group']) => {
      const rows = QUERIES.map((query, index) => ({ query, ranked: rankings[name][index] })).filter(
        (row) => !group || row.query.group === group,
      );
      return {
        mrr: average(rows.map((row) => reciprocalRank(row.ranked, row.query.relevant))),
        recall: average(rows.map((row) => recallAt(row.ranked, row.query.relevant))),
        empty: rows.filter((row) => row.ranked.length === 0).length / rows.length,
      };
    };
    const names = Object.keys(variants);
    const fused = names[3];

    if (process.env.EVAL_VERBOSE) {
      console.table(
        names.map((name) => {
          const all = summary(name);
          return {
            variante: name,
            'MRR@10': all.mrr.toFixed(3),
            'Recall@10': all.recall.toFixed(3),
            'sin resultados': `${Math.round(all.empty * 100)}%`,
            'MRR significado': summary(name, 'meaning').mrr.toFixed(3),
            'MRR palabras': summary(name, 'words').mrr.toFixed(3),
            'MRR mixtas': summary(name, 'mixed').mrr.toFixed(3),
          };
        }),
      );
      const calibration: Record<string, string>[] = [];
      for (const threshold of THRESHOLDS) {
        const ranked: string[][] = [];
        for (const query of QUERIES) ranked.push(await adapter(query, threshold));
        calibration.push({
          umbral: threshold.toFixed(2),
          'MRR@10': average(QUERIES.map((query, i) => reciprocalRank(ranked[i], query.relevant))).toFixed(3),
          'Recall@10': average(QUERIES.map((query, i) => recallAt(ranked[i], query.relevant))).toFixed(3),
          'resultados promedio': average(ranked.map((r) => r.length)).toFixed(1),
        });
      }
      console.log('Calibración del umbral de similitud de la fusión:');
      console.table(calibration);
      console.table(
        QUERIES.map((query, i) => ({
          búsqueda: query.text,
          actual: rankings[names[0]][i].slice(0, 3).map((key) => (query.relevant.includes(key) ? `${key}✓` : key)).join(' '),
          fusión: rankings[fused][i].slice(0, 3).map((key) => (query.relevant.includes(key) ? `${key}✓` : key)).join(' '),
        })),
      );
    }

    expect(summary(fused).mrr).toBeGreaterThan(summary(names[0]).mrr);
    expect(summary(fused).mrr).toBeGreaterThanOrEqual(MIN_MRR_AT_10);
  });
});
