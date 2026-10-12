import { ApplicationError } from '../../../shared/domain/application-error.js';

export class EmailAlreadyRegisteredError extends ApplicationError {
  readonly kind = 'conflict';
  readonly code = 'EMAIL_ALREADY_REGISTERED';

  constructor() {
    super('Email already registered');
  }
}

export class ConsentVersionMismatchError extends ApplicationError {
  readonly kind = 'validation';
  readonly code = 'CONSENT_VERSION_MISMATCH';

  constructor() {
    super('Accepted consent version is not the current one');
  }
}

/** Same error for wrong credentials, inactive accounts and accounts without password. */
export class InvalidCredentialsError extends ApplicationError {
  readonly kind = 'unauthenticated';
  readonly code = 'INVALID_CREDENTIALS';

  constructor() {
    super('Invalid credentials');
  }
}

export class InvalidRefreshTokenError extends ApplicationError {
  readonly kind = 'unauthenticated';
  readonly code = 'INVALID_REFRESH_TOKEN';

  constructor() {
    super('Invalid refresh token');
  }
}

export class InvalidOrExpiredLinkError extends ApplicationError {
  readonly kind = 'validation';
  readonly code = 'INVALID_OR_EXPIRED_LINK';

  constructor() {
    super('Invalid or expired link');
  }
}
