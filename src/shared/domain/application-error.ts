/**
 * Base error for the domain and application layers. It carries a stable code
 * for the API contract and a kind that the HTTP adapter maps to a status code,
 * so these layers never depend on HTTP.
 */
export type ErrorKind =
  | 'validation'
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'unavailable';

export interface FieldError {
  field: string;
  message: string;
}

export abstract class ApplicationError extends Error {
  abstract readonly kind: ErrorKind;
  abstract readonly code: string;
  readonly fields?: FieldError[];

  constructor(message: string, fields?: FieldError[]) {
    super(message);
    this.name = new.target.name;
    this.fields = fields;
  }
}

export class ValidationError extends ApplicationError {
  readonly kind = 'validation';
  readonly code = 'VALIDATION_ERROR';

  constructor(fields: FieldError[]) {
    super('Validation failed', fields);
  }
}

export class NotFoundError extends ApplicationError {
  readonly kind = 'not_found';
  readonly code = 'NOT_FOUND';

  constructor(resource: string) {
    super(`${resource} not found`);
  }
}

export class UnauthenticatedError extends ApplicationError {
  readonly kind = 'unauthenticated';
  readonly code = 'UNAUTHENTICATED';

  constructor() {
    super('Unauthorized');
  }
}

/** Resource-level authorization a role-only guard cannot decide (e.g. "your own organization"). */
export class ForbiddenError extends ApplicationError {
  readonly kind = 'forbidden';
  readonly code = 'FORBIDDEN';

  constructor() {
    super('Forbidden');
  }
}

/** An external service the request needs is not configured or not reachable. */
export class ServiceUnavailableError extends ApplicationError {
  readonly kind = 'unavailable';
  readonly code = 'SERVICE_UNAVAILABLE';

  constructor(service: string) {
    super(`${service} is not available`);
  }
}
