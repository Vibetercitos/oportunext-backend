import { ValidationError } from '../../../shared/domain/application-error.js';
import {
  type FieldProbabilities,
  assertValidFields,
  decideFields,
  fieldPassage,
  fieldsProblem,
} from './opportunity-field.js';

const probs = (values: Partial<FieldProbabilities>): FieldProbabilities => ({
  natural_sciences: 0,
  engineering: 0,
  medical_sciences: 0,
  agricultural_sciences: 0,
  social_sciences: 0,
  humanities: 0,
  any_field: 0,
  ...values,
});

describe('Áreas académicas de una convocatoria', () => {
  it.each([
    [[]],
    [['engineering']],
    [['medical_sciences', 'social_sciences']],
    [['any_field']],
  ])('acepta %j', (fields) => {
    expect(fieldsProblem(fields)).toBeNull();
    expect(() => assertValidFields(fields)).not.toThrow();
  });

  it.each([
    [['engineering', 'humanities', 'social_sciences'], 'At most 2'],
    [['engineering', 'engineering'], 'Repeated'],
    [['any_field', 'engineering'], 'goes alone'],
    [['astrology'], 'Unknown'],
  ])('rechaza %j con VALIDATION_ERROR', (fields, message) => {
    expect(fieldsProblem(fields)).toContain(message);
    expect(() => assertValidFields(fields)).toThrow(ValidationError);
  });

  it('el texto del clasificador es solo título e institución, con el prefijo de E5', () => {
    expect(
      fieldPassage('  Máster en Oceanografía ', 'Fundación Carolina (España)'),
    ).toBe('passage: Máster en Oceanografía. Fundación Carolina (España)');
    expect(fieldPassage('Research Grants', null)).toBe(
      'passage: Research Grants. ',
    );
  });
});

describe('Regla de decisión D4', () => {
  it('any_field va sola cuando es la más probable', () => {
    expect(
      decideFields(probs({ any_field: 0.9, humanities: 0.6 }), 0.4),
    ).toEqual(['any_field']);
  });

  it('toma hasta 2 áreas sobre el umbral, la más probable primero', () => {
    expect(
      decideFields(
        probs({
          engineering: 0.5,
          natural_sciences: 0.8,
          medical_sciences: 0.45,
        }),
        0.4,
      ),
    ).toEqual(['natural_sciences', 'engineering']);
  });

  it('ignora any_field si no es la más probable', () => {
    expect(
      decideFields(probs({ engineering: 0.9, any_field: 0.6 }), 0.4),
    ).toEqual(['engineering']);
  });

  it('queda sin clasificar si ninguna llega al umbral', () => {
    expect(
      decideFields(probs({ engineering: 0.3, any_field: 0.2 }), 0.4),
    ).toEqual([]);
  });
});
