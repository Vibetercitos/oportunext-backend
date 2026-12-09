import { Logger } from '@nestjs/common';
import { EmbeddingPort } from '../../../application/ports/embedding.port.js';

/** Hugging Face id of the ONNX export of multilingual-e5-small. */
export const E5_MODEL_ID = 'Xenova/multilingual-e5-small';

type Extractor = (
  texts: string[],
  options: { pooling: 'mean'; normalize: true },
) => Promise<{ tolist(): number[][] }>;

/**
 * `multilingual-e5-small` quantized to 8 bits (384 dimensions), run in this
 * process with Transformers.js and ONNX Runtime (prueba técnica de ONNX). The
 * library and the model load on first use or on `warmUp`, so a disabled or
 * unused embedder costs no memory. Vectors are mean-pooled and unit-length.
 */
export class TransformersEmbedder extends EmbeddingPort {
  readonly modelVersion = 'multilingual-e5-small-q8';
  private readonly logger = new Logger(TransformersEmbedder.name);
  private extractor: Promise<Extractor> | null = null;

  constructor(private readonly options: { cacheDir?: string } = {}) {
    super();
  }

  /** Starts loading the model without waiting; a failure is retried on next use. */
  warmUp(): void {
    this.load().catch(() => undefined);
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const extractor = await this.load();
    const output = await extractor(texts, { pooling: 'mean', normalize: true });
    return output.tolist();
  }

  private load(): Promise<Extractor> {
    this.extractor ??= this.create().catch((error: unknown) => {
      this.extractor = null;
      this.logger.error(`Could not load ${E5_MODEL_ID}: ${String(error)}`);
      throw error;
    });
    return this.extractor;
  }

  private async create(): Promise<Extractor> {
    const started = Date.now();
    const { env, pipeline } = await import('@huggingface/transformers');
    if (this.options.cacheDir) env.cacheDir = this.options.cacheDir;
    const extractor = (await pipeline('feature-extraction', E5_MODEL_ID, {
      dtype: 'q8',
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
