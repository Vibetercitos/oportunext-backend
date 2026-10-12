import { ApplicationError, type ErrorKind } from '../../../shared/domain/application-error.js';

export class ApplicationNotFoundError extends ApplicationError {
  readonly kind: ErrorKind = 'not_found';
  readonly code = 'NOT_FOUND';

  constructor(id?: string) {
    super(id ? `Postulación ${id} no encontrada` : 'Postulación no encontrada');
  }
}

export class ProfileIncompleteError extends ApplicationError {
  readonly kind: ErrorKind = 'validation';
  readonly code = 'PROFILE_INCOMPLETE';

  constructor() {
    super('El perfil debe estar completo para poder postular a una convocatoria');
  }
}

export class ApplicationDuplicateError extends ApplicationError {
  readonly kind: ErrorKind = 'conflict';
  readonly code = 'APPLICATION_DUPLICATE';

  constructor() {
    super('Ya has postulado a esta convocatoria');
  }
}

export class OpportunityNotFoundError extends ApplicationError {
  readonly kind: ErrorKind = 'not_found';
  readonly code = 'OPPORTUNITY_NOT_FOUND';

  constructor() {
    super('La convocatoria especificada no existe o no está vigente');
  }
}

export class InvalidApplicationStatusTransitionError extends ApplicationError {
  readonly kind: ErrorKind = 'validation';
  readonly code = 'INVALID_STATUS_TRANSITION';

  constructor(from: string, to: string) {
    super(`Transición de estado no válida de '${from}' a '${to}'`);
  }
}

export class ApplicationAlreadyResolvedError extends ApplicationError {
  readonly kind: ErrorKind = 'validation';
  readonly code = 'APPLICATION_ALREADY_RESOLVED';

  constructor() {
    super('No se puede retirar una postulación que ya ha sido aceptada o rechazada');
  }
}

export class UnauthorizedManagerError extends ApplicationError {
  readonly kind: ErrorKind = 'forbidden';
  readonly code = 'FORBIDDEN';

  constructor() {
    super('No tienes permiso para ver o gestionar postulantes de esta convocatoria');
  }
}
