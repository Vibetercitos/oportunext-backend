import { ValidationError } from '../../../shared/domain/application-error.js';

export const PERSON_NAME_LIMITS = { min: 2, max: 80 } as const;

/** First names and last names of an account: trimmed, single spaces, 2..80 characters. */
export class PersonName {
  private constructor(
    readonly firstName: string,
    readonly lastName: string,
  ) {}

  static create(
    firstName: string,
    lastName: string,
    fields: { firstName: string; lastName: string } = {
      firstName: 'firstName',
      lastName: 'lastName',
    },
  ): PersonName {
    const errors: { field: string; message: string }[] = [];
    const first = normalize(firstName);
    const last = normalize(lastName);
    if (!isValid(first)) errors.push({ field: fields.firstName, message: lengthMessage });
    if (!isValid(last)) errors.push({ field: fields.lastName, message: lengthMessage });
    if (errors.length > 0) throw new ValidationError(errors);
    return new PersonName(first, last);
  }
}

const lengthMessage = `Must be between ${PERSON_NAME_LIMITS.min} and ${PERSON_NAME_LIMITS.max} characters`;

function normalize(value: string | null | undefined): string {
  return (value ?? '').trim().replace(/\s+/g, ' ');
}

function isValid(value: string): boolean {
  return value.length >= PERSON_NAME_LIMITS.min && value.length <= PERSON_NAME_LIMITS.max;
}
