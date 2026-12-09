/**
 * Turns texts into unit-length vectors of meaning (sentence embeddings).
 * The caller adds the E5 prefixes (`domain/semantic-search.ts`).
 */
export abstract class EmbeddingPort {
  /** Vectors of another model version are never compared with these. */
  abstract readonly modelVersion: string;

  /** One vector per text, in the same order; rejects if the model is unavailable. */
  abstract embed(texts: string[]): Promise<number[][]>;
}
