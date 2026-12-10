import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ruleFields } from '../../src/modules/opportunity/domain/field-rules.js';
import {
  OPPORTUNITY_FIELDS,
  type OpportunityField,
} from '../../src/modules/opportunity/domain/opportunity-field.js';
import { TransformersEmbedder } from '../../src/modules/opportunity/infrastructure/out/embedding/transformers-embedder.js';
import {
  JsonFieldClassifier,
  loadFieldModel,
} from '../../src/modules/opportunity/infrastructure/out/field-classifier/json-field-classifier.js';

/**
 * Minimum macro-F1 of the shipped classifier on the frozen test set, labeled
 * blind by a person (ml/field-classifier). Measured with the current model and
 * rounded down to 0.05. A new model raises it in the same commit; one that
 * lowers the measured value below it fails CI. Detail: `npm run eval:fields`.
 *
 * fields-v1 (10/12/2026): macro-F1 0.747 (keyword rules 0.695), the same as
 * ml/field-classifier/reports/test.md.
 */
const MIN_MACRO_F1 = 0.7;

/** SHA-256 of the sorted ids of the test set (ml/field-classifier/data/splits.json). */
const TEST_SET_SHA256 =
  '275cbeb57cea781e21fae5acc49eef256d070c723685a5859e02861fa08d967b';

interface TestItem {
  id: string;
  title: string;
  institution: string;
  fields: OpportunityField[];
}

const testSet = JSON.parse(
  readFileSync('test/field-eval/test-set.json', 'utf8'),
) as {
  sha256Ids: string;
  items: TestItem[];
};

function f1Scores(
  truth: OpportunityField[][],
  predicted: OpportunityField[][],
) {
  const perField = {} as Record<OpportunityField, number>;
  let tpAll = 0;
  let fpAll = 0;
  let fnAll = 0;
  for (const field of OPPORTUNITY_FIELDS) {
    let tp = 0;
    let fp = 0;
    let fn = 0;
    truth.forEach((labels, i) => {
      const inTruth = labels.includes(field);
      const inPredicted = predicted[i].includes(field);
      if (inTruth && inPredicted) tp++;
      else if (inPredicted) fp++;
      else if (inTruth) fn++;
    });
    perField[field] = tp + fp + fn === 0 ? 0 : (2 * tp) / (2 * tp + fp + fn);
    tpAll += tp;
    fpAll += fp;
    fnAll += fn;
  }
  const macro =
    OPPORTUNITY_FIELDS.reduce((sum, field) => sum + perField[field], 0) /
    OPPORTUNITY_FIELDS.length;
  return { macro, micro: (2 * tpAll) / (2 * tpAll + fpAll + fnAll), perField };
}

describe('Evaluación del clasificador por área (conjunto de prueba congelado)', () => {
  it('el conjunto de prueba es el congelado', () => {
    const ids = testSet.items.map((item) => item.id).sort();
    expect(createHash('sha256').update(ids.join('\n')).digest('hex')).toBe(
      TEST_SET_SHA256,
    );
    expect(testSet.sha256Ids).toBe(TEST_SET_SHA256);
  });

  it(`F1 macro del modelo ≥ ${MIN_MACRO_F1}`, async () => {
    const model = loadFieldModel();
    const embedder = new TransformersEmbedder({
      cacheDir: process.env.EMBEDDINGS_CACHE_DIR ?? '.cache/models',
    });
    const classifier = new JsonFieldClassifier(model, embedder);
    expect(classifier.modelVersion).toBe(model.version);

    const truth = testSet.items.map((item) => item.fields);
    const predicted: OpportunityField[][] = [];
    for (const item of testSet.items) {
      const result = await classifier.classify(item.title, item.institution);
      expect(result.modelVersion).toBe(model.version);
      predicted.push(result.fields);
    }
    const scores = f1Scores(truth, predicted);
    const rules = f1Scores(
      truth,
      testSet.items.map((item) => ruleFields(item.title, item.institution)),
    );

    if (process.env.EVAL_VERBOSE) {
      console.table(
        Object.fromEntries([
          [
            'macro',
            { modelo: scores.macro.toFixed(3), reglas: rules.macro.toFixed(3) },
          ],
          [
            'micro',
            { modelo: scores.micro.toFixed(3), reglas: rules.micro.toFixed(3) },
          ],
          ...OPPORTUNITY_FIELDS.map((field) => [
            field,
            {
              modelo: scores.perField[field].toFixed(2),
              reglas: rules.perField[field].toFixed(2),
            },
          ]),
        ]),
      );
    }
    expect(scores.macro).toBeGreaterThanOrEqual(MIN_MACRO_F1);
  });
});
