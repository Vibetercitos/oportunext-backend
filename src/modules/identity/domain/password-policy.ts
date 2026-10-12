import { ValidationError } from '../../../shared/domain/application-error.js';

export const PASSWORD_MIN_LENGTH = 10;
/** bcrypt ignores everything after 72 bytes. */
export const PASSWORD_MAX_BYTES = 72;

const encoder = new TextEncoder();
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
        message: `Password must have at least ${PASSWORD_MIN_LENGTH} characters`,
      },
    ]);
  }
  if (encoder.encode(password).length > PASSWORD_MAX_BYTES) {
    throw new ValidationError([
      {
        field,
        message: `Password must have at most ${PASSWORD_MAX_BYTES} bytes`,
      },
    ]);
  }
}
