import { ValidationError } from '../../../shared/domain/application-error.js';

/**
 * Academic area of an external opportunity (openspec add-clasificacion-areas,
 * D1): the six OECD Fields of R&D, adapted, plus "any field". Named `field`
 * because `area` is already the INEI geographic area of the search.
 */
export const OPPORTUNITY_FIELDS = [
  'natural_sciences',
  'engineering',
  'medical_sciences',
  'agricultural_sciences',
  'social_sciences',
  'humanities',
  'any_field',
] as const;
export type OpportunityField = (typeof OPPORTUNITY_FIELDS)[number];

/** Who set the fields: the classifier job or an administrator. */
export const FIELD_SOURCES = ['model', 'manual'] as const;
export type FieldSource = (typeof FIELD_SOURCES)[number];

export const MAX_FIELDS = 2;

export function isOpportunityField(value: string): value is OpportunityField {
  return (OPPORTUNITY_FIELDS as readonly string[]).includes(value);
}

/** Reason why a list of fields is not valid, or null. Empty means "unclassified". */
export function fieldsProblem(fields: readonly string[]): string | null {
  if (fields.some((field) => !isOpportunityField(field)))
    return 'Unknown academic field';
  if (new Set(fields).size !== fields.length) return 'Repeated academic field';
  if (fields.length > MAX_FIELDS)
    return `At most ${MAX_FIELDS} academic fields`;
  if (fields.includes('any_field') && fields.length > 1)
    return '"any_field" goes alone';
  return null;
}

/** Throws VALIDATION_ERROR unless the fields follow the labeling guide. */
export function assertValidFields(
  fields: readonly string[],
): asserts fields is OpportunityField[] {
  const problem = fieldsProblem(fields);
  if (problem)
    throw new ValidationError([{ field: 'fields', message: problem }]);
}

/**
 * Text the classifier reads: title and institution only (guide, rule 2), with
 * the E5 passage prefix. Its hash tells the job when to classify again.
 */
export function fieldPassage(
  title: string,
  institution: string | null,
): string {
  return `passage: ${title.trim()}. ${(institution ?? '').trim()}`;
}

/** Probability per field, as returned by the classifier. */
export type FieldProbabilities = Record<OpportunityField, number>;

/**
 * Decision rule D4: `any_field` alone when it is the most likely and reaches
 * the threshold; otherwise up to two areas with p >= threshold, most likely
 * first; [] (unclassified) when none reaches it. Ties keep the catalog order.
 */
export function decideFields(
  probabilities: FieldProbabilities,
  threshold: number,
): OpportunityField[] {
  const ranked = [...OPPORTUNITY_FIELDS].sort(
    (a, b) => probabilities[b] - probabilities[a],
  );
  if (ranked[0] === 'any_field' && probabilities.any_field >= threshold)
    return ['any_field'];
  return ranked
    .filter(
      (field) => field !== 'any_field' && probabilities[field] >= threshold,
    )
    .slice(0, MAX_FIELDS);
}
