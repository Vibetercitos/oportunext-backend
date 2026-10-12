import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '../domain/role.js';
import type { AuthenticatedRequest } from './access-token.js';
import { ROLES_KEY } from './decorators.js';

/** Runs after JwtAuthGuard; the 403 does not reveal which roles are allowed. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!roles || roles.length === 0) return true;

    const { actor } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!actor || !roles.includes(actor.role)) throw new ForbiddenException();
    return true;
  }
}
