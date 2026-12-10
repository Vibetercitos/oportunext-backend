import { readFileSync } from 'node:fs';
import { Logger } from '@nestjs/common';
import type { EmbeddingPort } from '../../../application/ports/embedding.port.js';
import {
  type FieldClassification,
  FieldClassifierPort,
} from '../../../application/ports/field-classifier.port.js';
import { ruleFields } from '../../../domain/field-rules.js';
import {
  type FieldProbabilities,
  OPPORTUNITY_FIELDS,
  type OpportunityField,
  decideFields,
  fieldPassage,
} from '../../../domain/opportunity-field.js';

/** What train.py exports (ml/field-classifier). */
export interface FieldModel {
  version: string;
  fields: OpportunityField[];
  embedding: { model: string; revision: string; dimensions: number };
  rulesWeight: number;
  thresholds: { decision: number; review: number };
  weights: Record<OpportunityField, { embedding: number[]; rules: number[] }>;
  bias: Record<OpportunityField, number>;
}

/** Version stored when only the keyword rules answered (no embeddings). */
export const RULES_VERSION = 'rules-v1';

export function loadFieldModel(
  url: URL = new URL('./model.json', import.meta.url),
): FieldModel {
  return JSON.parse(readFileSync(url, 'utf8')) as FieldModel;
}

function sigmoid(z: number): number {
  return z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z));
}

/**
 * Probability per field of the hybrid model (D2): dot product of the e5
 * vector, plus the rule indicators, plus the bias, then a sigmoid. Same
 * summation order as features.HybridModel in Python (parity test).
 */
export function fieldProbabilities(
  model: FieldModel,
  vector: readonly number[],
  rules: readonly OpportunityField[],
): FieldProbabilities {
  const probabilities = {} as FieldProbabilities;
  for (const field of OPPORTUNITY_FIELDS) {
    const weights = model.weights[field];
    let z = 0;
    for (let i = 0; i < weights.embedding.length; i++)
      z += weights.embedding[i] * vector[i];
    OPPORTUNITY_FIELDS.forEach((other, k) => {
      if (rules.includes(other)) z += weights.rules[k] * model.rulesWeight;
    });
    z += model.bias[field];
    probabilities[field] = sigmoid(z);
  }
  return probabilities;
}

/**
 * The trained classifier, inside the API (D3): asks the embedder already
 * loaded for the semantic search for the vector, adds the keyword rules and
 * applies the decision rule. Without that exact embedding model (disabled,
 * another revision, or failing), it answers with the rules alone and says so
 * in `modelVersion`, so the job classifies again when the model is back.
 */
export class JsonFieldClassifier extends FieldClassifierPort {
  private readonly logger = new Logger(JsonFieldClassifier.name);
  private readonly expectedEmbedder: string;

  constructor(
    private readonly model: FieldModel,
    private readonly embeddings: EmbeddingPort,
  ) {
    super();
    this.expectedEmbedder = `multilingual-e5-small-q8@${model.embedding.revision.slice(0, 7)}-single`;
  }

  get modelVersion(): string {
    return this.embeddings.modelVersion === this.expectedEmbedder
      ? this.model.version
      : RULES_VERSION;
  }

  get reviewThreshold(): number {
    return this.model.thresholds.review;
  }

  async classify(
    title: string,
    institution: string | null,
  ): Promise<FieldClassification> {
    const rules = ruleFields(title, institution);
    if (this.modelVersion === RULES_VERSION) return this.rulesOnly(rules);
    let vector: number[];
    try {
      [vector] = await this.embeddings.embed([
        fieldPassage(title, institution),
      ]);
    } catch (error) {
      this.logger.warn(
        `Embedding failed, classifying with the keyword rules: ${String(error)}`,
      );
      return this.rulesOnly(rules);
    }
    if (vector?.length !== this.model.embedding.dimensions) {
      throw new Error(
        `Expected a vector of ${this.model.embedding.dimensions} dimensions`,
      );
    }
    const probabilities = fieldProbabilities(this.model, vector, rules);
    return {
      fields: decideFields(probabilities, this.model.thresholds.decision),
      confidence: Math.max(...Object.values(probabilities)),
      modelVersion: this.model.version,
    };
  }

  private rulesOnly(rules: OpportunityField[]): FieldClassification {
    return { fields: rules, confidence: null, modelVersion: RULES_VERSION };
  }
}
