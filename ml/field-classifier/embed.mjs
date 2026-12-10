// Vectors for the field classifier (design D2): the same model, revision and
// options as the API embedder (src/.../embedding/transformers-embedder.ts).
//
//   node ml/field-classifier/embed.mjs        # after `npm ci` in the repo
//
// Reads data/items.csv and writes data/vectors.json ({ id: number[384] }),
// which is not versioned: it is recomputed from the pinned model.
import { env, pipeline } from '@huggingface/transformers';
import { readFileSync, writeFileSync } from 'node:fs';

import { parseCsv } from './export.mjs';

export const MODEL_ID = 'Xenova/multilingual-e5-small';
export const MODEL_REVISION = '761b726dd34fb83930e26aab4e9ac3899aa1fa78';

/** The classifier input: title and institution only (guide, rule 2). */
export const passageOf = (title, institution) => `passage: ${title.trim()}. ${institution.trim()}`;

const here = new URL('.', import.meta.url);
if (process.env.HF_CACHE_DIR) env.cacheDir = process.env.HF_CACHE_DIR;
const extractor = await pipeline('feature-extraction', MODEL_ID, { dtype: 'q8', revision: MODEL_REVISION });
const items = parseCsv(readFileSync(new URL('data/items.csv', here), 'utf8'));
const vectors = {};
// One passage per call, like the API job (refresh-opportunity-embeddings):
// inside a batch the padding changes the vector of the quantized model.
for (const item of items) {
  const output = await extractor([passageOf(item.title, item.institution)], { pooling: 'mean', normalize: true });
  vectors[item.id] = output.tolist()[0];
}
writeFileSync(new URL('data/vectors.json', here), JSON.stringify(vectors));
console.log(`${Object.keys(vectors).length} vectores (${MODEL_ID}@${MODEL_REVISION.slice(0, 7)}, q8)`);
