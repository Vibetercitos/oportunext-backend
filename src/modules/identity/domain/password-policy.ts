import { ValidationError } from '../../../shared/domain/application-error.js';

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 64;

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/** Counts characters as the user sees them (an emoji or "á" is one). */
function characterCount(value: string): number {
  let count = 0;
  for (const _segment of segmenter.segment(value)) count++;
  return count;
}

/** Throws a VALIDATION_ERROR when a plain password breaks the policy. */
export function assertPasswordPolicy(
  password: string,
  field = 'password',
): void {
  if (characterCount(password) < PASSWORD_MIN_LENGTH) {
    throw new ValidationError([
      {
        field,
        message: `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`,
      },
    ]);
  }
  if (characterCount(password) > PASSWORD_MAX_LENGTH) {
    throw new ValidationError([
      {
        field,
        message: `La contraseña debe tener como máximo ${PASSWORD_MAX_LENGTH} caracteres.`,
      },
    ]);
  }
  const requirements: Array<[RegExp, string]> = [
    [/\p{Lu}/u, 'Incluye al menos una letra mayúscula.'],
    [/\p{Ll}/u, 'Incluye al menos una letra minúscula.'],
    [/\p{Nd}/u, 'Incluye al menos un número.'],
    [/[^\p{L}\p{N}\s]/u, 'Incluye al menos un símbolo, como !, @ o #.'],
  ];
  for (const [pattern, message] of requirements) {
    if (!pattern.test(password)) throw new ValidationError([{ field, message }]);
  }
}
