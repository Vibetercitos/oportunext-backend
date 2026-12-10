import { Logger } from '@nestjs/common';
import { EmbeddingPort } from '../../../application/ports/embedding.port.js';
import { QUERY_EMBEDDING_TIMEOUT_MS } from '../../../domain/semantic-search.js';

/** Hugging Face id of the ONNX export of multilingual-e5-small. */
export const E5_MODEL_ID = 'Xenova/multilingual-e5-small';

/**
 * Fixed commit of the model repository: a change upstream never reaches an
 * image or mixes with stored vectors unnoticed. Changing it changes
 * `modelVersion`, so the job recomputes every vector.
 */
export const E5_MODEL_REVISION = '761b726dd34fb83930e26aab4e9ac3899aa1fa78';

/** Inferences at once: one keeps ONNX from taking every core of the API. */
const CONCURRENCY = 1;
/**
 * ONNX Runtime threads. By default it starts one per core of the host, which
 * in a container limited to 1 vCPU gets the whole process throttled: during
 * the backfill every request, even without text, took 3–6 s in Railway.
 */
const ONNX_THREADS = 1;
/** Calls waiting beyond this are rejected at once (the search uses words). */
const MAX_PENDING = 4;
/** After the model fails to load, calls are rejected for this long. */
const LOAD_RETRY_MS = 5 * 60_000;
/** Vectors of single texts (queries) kept: paging repeats the same query. */
const CACHE_SIZE = 256;

/** How often the summary of the query embeddings is logged, if any. */
const REPORT_EVERY_MS = 60_000;

/** Outcomes of the query embeddings (single texts) since the last report. */
export interface QueryEmbeddingStats {
  /** Answered from the cache, without the model. */
  cached: number;
  /** Computed in time for the search. */
  computed: number;
  /** Took longer than the search waits: it used words alone. */
  late: number;
  /** Rejected because the queue was full: words alone. */
  rejected: number;
  /** The model failed or was not loaded: words alone. */
  failed: number;
  /** Slowest computed or late query, waiting in the queue included. */
  maxMs: number;
}

const noQueries = (): QueryEmbeddingStats => ({
  cached: 0,
  computed: 0,
  late: 0,
  rejected: 0,
  failed: 0,
  maxMs: 0,
});

export type Extractor = (
  texts: string[],
  options: { pooling: 'mean'; normalize: true },
) => Promise<{ tolist(): number[][] }>;

export interface TransformersEmbedderOptions {
  cacheDir?: string;
  /**
   * False in the Docker image: the model is read from
   * `<cacheDir>/Xenova/multilingual-e5-small/`, never downloaded.
   */
  allowRemoteModels?: boolean;
  /** Replaces loading the real model (tests). */
  load?: () => Promise<Extractor>;
  now?: () => number;
  /** Receives each summary of the query embeddings; logs it by default. */
  report?: (stats: QueryEmbeddingStats) => void;
}

/**
 * `multilingual-e5-small` quantized to 8 bits (384 dimensions), run in this
 * process with Transformers.js and ONNX Runtime (prueba técnica de ONNX). The
 * library and the model load on first use or on `warmUp`, so a disabled or
 * unused embedder costs no memory. Vectors are mean-pooled and unit-length.
 *
 * Bounded so a burst of searches cannot take the API's CPU: one inference at
 * a time, a short queue, and an immediate rejection beyond it.
 */
export class TransformersEmbedder extends EmbeddingPort {
  /**
   * Identifies how a vector was made. `single`: one text per call, without
   * padding; the vectors made in batches before it are recomputed.
   */
  readonly modelVersion = `multilingual-e5-small-q8@${E5_MODEL_REVISION.slice(0, 7)}-single`;
  private readonly logger = new Logger(TransformersEmbedder.name);
  private extractor: Promise<Extractor> | null = null;
  private failedAt: number | null = null;
  private active = 0;
  private readonly waiting: (() => void)[] = [];
  private readonly cache = new Map<string, number[]>();
  private readonly now: () => number;
  private stats = noQueries();
  private reporter: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly options: TransformersEmbedderOptions = {}) {
    super();
    this.now = options.now ?? Date.now;
  }

  /**
   * Logs and resets the counts of the query embeddings. Every search that
   * fell back to words alone is in `late`, `rejected` or `failed`.
   */
  reportQueries(): void {
    const stats = this.stats;
    this.stats = noQueries();
    if (stats.cached + stats.computed + stats.late + stats.rejected + stats.failed === 0) return;
    if (this.options.report) return this.options.report(stats);
    const fallbacks = stats.late + stats.rejected + stats.failed;
    const line =
      `Query embeddings: ${stats.computed} computed, ${stats.cached} cached, ` +
      `${fallbacks} fell back to words (late ${stats.late}, rejected ${stats.rejected}, ` +
      `failed ${stats.failed}), slowest ${stats.maxMs} ms`;
    if (fallbacks > 0) this.logger.warn(line);
    else this.logger.log(line);
  }

  /** Starts loading the model without waiting. */
  warmUp(): void {
    this.load().catch(() => undefined);
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    if (texts.length > 1) return this.compute(texts);
    // A single text is a search query (the job sends one passage per call too,
    // but it is not a search: only queries are counted, by their prefix).
    const isQuery = texts[0].startsWith('query: ');
    const cached = this.cache.get(texts[0]);
    if (cached) {
      if (isQuery) this.count('cached');
      return [cached];
    }
    const started = this.now();
    try {
      const vectors = await this.compute(texts);
      this.remember(texts[0], vectors[0]);
      if (isQuery) {
        const ms = this.now() - started;
        this.count(ms > QUERY_EMBEDDING_TIMEOUT_MS ? 'late' : 'computed', ms);
      }
      return vectors;
    } catch (error) {
      if (isQuery) {
        const full = error instanceof Error && error.message === 'Embedding queue is full';
        this.count(full ? 'rejected' : 'failed');
      }
      throw error;
    }
  }

  private compute(texts: string[]): Promise<number[][]> {
    return this.limited(async () => {
      const extractor = await this.load();
      const output = await extractor(texts, { pooling: 'mean', normalize: true });
      return output.tolist();
    });
  }

  private count(outcome: Exclude<keyof QueryEmbeddingStats, 'maxMs'>, ms = 0): void {
    this.stats[outcome]++;
    this.stats.maxMs = Math.max(this.stats.maxMs, ms);
    if (!this.reporter) {
      this.reporter = setInterval(() => this.reportQueries(), REPORT_EVERY_MS);
      this.reporter.unref();
    }
  }

  private async limited<T>(task: () => Promise<T>): Promise<T> {
    if (this.active >= CONCURRENCY) {
      if (this.waiting.length >= MAX_PENDING) {
        throw new Error('Embedding queue is full');
      }
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    } else {
      this.active++;
    }
    try {
      return await task();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active--;
    }
  }

  private remember(text: string, vector: number[]): void {
    this.cache.delete(text);
    this.cache.set(text, vector);
    if (this.cache.size > CACHE_SIZE) {
      this.cache.delete(this.cache.keys().next().value!);
    }
  }

  private load(): Promise<Extractor> {
    if (this.failedAt !== null && this.now() - this.failedAt < LOAD_RETRY_MS) {
      return Promise.reject(new Error('Embedding model failed to load recently'));
    }
    this.extractor ??= (this.options.load ?? (() => this.create()))()
      .then((extractor) => {
        this.failedAt = null;
        return extractor;
      })
      .catch((error: unknown) => {
        this.extractor = null;
        this.failedAt = this.now();
        this.logger.error(`Could not load ${E5_MODEL_ID}: ${String(error)}`);
        throw error;
      });
    return this.extractor;
  }

  private async create(): Promise<Extractor> {
    const started = Date.now();
    const { env, pipeline } = await import('@huggingface/transformers');
    const { cacheDir, allowRemoteModels = true } = this.options;
    if (cacheDir) env.cacheDir = cacheDir;
    env.allowRemoteModels = allowRemoteModels;
    // Offline, Transformers.js reads `<localModelPath>/<model id>/`, not the
    // per-revision cache: the Docker image copies the pinned files there.
    if (!allowRemoteModels && cacheDir) env.localModelPath = cacheDir;
    const extractor = (await pipeline('feature-extraction', E5_MODEL_ID, {
      dtype: 'q8',
      revision: E5_MODEL_REVISION,
      session_options: {
        intraOpNumThreads: ONNX_THREADS,
        interOpNumThreads: ONNX_THREADS,
      },
    })) as unknown as Extractor;
    this.logger.log(`${E5_MODEL_ID} loaded in ${Date.now() - started} ms`);
    return extractor;
  }
}

/** EMBEDDINGS_PROVIDER=disabled: the search answers by words alone. */
export class DisabledEmbedder extends EmbeddingPort {
  readonly modelVersion = 'disabled';

  embed(): Promise<number[][]> {
    return Promise.reject(new Error('Embeddings are disabled'));
  }
}
