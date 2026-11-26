const STOPWORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'e', 'o', 'u', 'en', 'con', 'para', 'por', 'a', 'al']);

/** Lowercase words without accents (ñ becomes n), short words and stopwords. */
export function tokenize(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1 && !STOPWORDS.has(word));
}

export type TermVector = Map<string, number>;

/** Smoothed inverse document frequency over a collection of token lists. */
export function inverseDocumentFrequency(documents: string[][]): Map<string, number> {
  const documentFrequency = new Map<string, number>();
  for (const tokens of documents) {
    for (const token of new Set(tokens)) {
      documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
    }
  }
  const total = documents.length;
  const idf = new Map<string, number>();
  for (const [token, frequency] of documentFrequency) {
    idf.set(token, Math.log((1 + total) / (1 + frequency)) + 1);
  }
  return idf;
}

/** Term frequency × IDF; a token never seen in the collection weighs as rare. */
export function weigh(tokens: string[], idf: Map<string, number>, unseenIdf: number): TermVector {
  const vector: TermVector = new Map();
  for (const token of tokens) {
    vector.set(token, (vector.get(token) ?? 0) + 1);
  }
  for (const [token, frequency] of vector) {
    vector.set(token, frequency * (idf.get(token) ?? unseenIdf));
  }
  return vector;
}

export function cosine(left: TermVector, right: TermVector): number {
  let dot = 0;
  for (const [token, weight] of left) dot += weight * (right.get(token) ?? 0);
  if (dot === 0) return 0;
  const norm = (vector: TermVector) => Math.sqrt([...vector.values()].reduce((sum, w) => sum + w * w, 0));
  return dot / (norm(left) * norm(right));
}
