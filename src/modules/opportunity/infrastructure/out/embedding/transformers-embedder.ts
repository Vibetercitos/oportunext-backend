import { Logger } from '@nestjs/common';
import { EmbeddingPort } from '../../../application/ports/embedding.port.js';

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

  constructor(private readonly options: TransformersEmbedderOptions = {}) {
    super();
    this.now = options.now ?? Date.now;
  }

  /** Starts loading the model without waiting. */
  warmUp(): void {
    this.load().catch(() => undefined);
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const cached = texts.length === 1 ? this.cache.get(texts[0]) : undefined;
    if (cached) return [cached];
    const vectors = await this.limited(async () => {
      const extractor = await this.load();
      const output = await extractor(texts, { pooling: 'mean', normalize: true });
      return output.tolist();
    });
    if (texts.length === 1) this.remember(texts[0], vectors[0]);
    return vectors;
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
