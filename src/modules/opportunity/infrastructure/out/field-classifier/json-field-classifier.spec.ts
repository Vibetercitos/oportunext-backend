import { readFileSync } from 'node:fs';
import { EmbeddingPort } from '../../../application/ports/embedding.port.js';
import type {
  FieldProbabilities,
  OpportunityField,
} from '../../../domain/opportunity-field.js';
import {
  JsonFieldClassifier,
  RULES_VERSION,
  fieldProbabilities,
  loadFieldModel,
} from './json-field-classifier.js';

interface ParityCase {
  title: string;
  institution: string;
  vector: number[];
  ruleFields: OpportunityField[];
  probabilities: FieldProbabilities;
  fields: OpportunityField[];
}

const model = loadFieldModel();
const fixtures = JSON.parse(
  readFileSync(new URL('./parity-fixtures.json', import.meta.url), 'utf8'),
) as { version: string; tolerance: number; cases: ParityCase[] };
const E5 = `multilingual-e5-small-q8@${model.embedding.revision.slice(0, 7)}-single`;

class FakeEmbedder extends EmbeddingPort {
  constructor(
    readonly modelVersion: string,
    private readonly answer: (passage: string) => number[] | Error,
  ) {
    super();
  }

  embed(texts: string[]): Promise<number[][]> {
    const result = this.answer(texts[0]);
    return result instanceof Error
      ? Promise.reject(result)
      : Promise.resolve([result]);
  }
}

describe('JsonFieldClassifier', () => {
  it('model.json es la versión de los casos de paridad y pesa menos de 1 MB', () => {
    expect(model.version).toBe(fixtures.version);
    expect(
      readFileSync(new URL('./model.json', import.meta.url)).byteLength,
    ).toBeLessThan(1024 * 1024);
  });

  it('da las mismas probabilidades que Python (diferencia ≤ 1e-6) en los casos de paridad', () => {
    expect(fixtures.cases.length).toBeGreaterThanOrEqual(20);
    let worst = 0;
    for (const item of fixtures.cases) {
      const probabilities = fieldProbabilities(
        model,
        item.vector,
        item.ruleFields,
      );
      for (const [field, expected] of Object.entries(item.probabilities)) {
        worst = Math.max(
          worst,
          Math.abs(probabilities[field as OpportunityField] - expected),
        );
      }
    }
    expect(worst).toBeLessThanOrEqual(fixtures.tolerance);
  });

  it('clasifica igual que Python con el vector del embedder y las reglas', async () => {
    for (const item of fixtures.cases) {
      const classifier = new JsonFieldClassifier(
        model,
        new FakeEmbedder(E5, () => item.vector),
      );
      const result = await classifier.classify(item.title, item.institution);
      expect(result.fields).toEqual(item.fields);
      expect(result.modelVersion).toBe(model.version);
      expect(result.confidence).toBeCloseTo(
        Math.max(...Object.values(item.probabilities)),
        6,
      );
    }
  });

  it('pide el vector solo con título e institución', async () => {
    const passages: string[] = [];
    const vector = fixtures.cases[0].vector;
    const classifier = new JsonFieldClassifier(
      model,
      new FakeEmbedder(E5, (passage) => (passages.push(passage), vector)),
    );
    await classifier.classify(
      'Máster en Oceanografía',
      'Fundación Carolina (España)',
    );
    expect(passages).toEqual([
      'passage: Máster en Oceanografía. Fundación Carolina (España)',
    ]);
  });

  it('sin embeddings clasifica solo con las reglas y lo dice en la versión', async () => {
    const classifier = new JsonFieldClassifier(
      model,
      new FakeEmbedder('disabled', () => new Error('off')),
    );
    expect(classifier.modelVersion).toBe(RULES_VERSION);
    await expect(
      classifier.classify('Máster en Salud Pública', 'Fundación Carolina'),
    ).resolves.toEqual({
      fields: ['medical_sciences'],
      confidence: null,
      modelVersion: RULES_VERSION,
    });
  });

  it('con otra revisión del modelo de embeddings tampoco usa los pesos', () => {
    const classifier = new JsonFieldClassifier(
      model,
      new FakeEmbedder('multilingual-e5-small-q8@0000000-single', () => []),
    );
    expect(classifier.modelVersion).toBe(RULES_VERSION);
  });

  it('si el embedder falla, cae a las reglas', async () => {
    const classifier = new JsonFieldClassifier(
      model,
      new FakeEmbedder(E5, () => new Error('model failed')),
    );
    const result = await classifier.classify(
      'Research Grants in Germany',
      'DAAD',
    );
    expect(result).toEqual({
      fields: ['any_field'],
      confidence: null,
      modelVersion: RULES_VERSION,
    });
  });
});
