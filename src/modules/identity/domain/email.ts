import { ValidationError } from '../../../shared/domain/application-error.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LENGTH = 254;

/** Email normalized (trimmed and lowercased) before it is stored or compared. */
export class Email {
  private constructor(readonly value: string) {}

  static create(raw: string, field = 'email'): Email {
    const value = raw.trim().toLowerCase();
    if (value.length > MAX_LENGTH || !EMAIL_PATTERN.test(value)) {
      throw new ValidationError([{ field, message: 'Invalid email' }]);
    }
    return new Email(value);
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }
}
