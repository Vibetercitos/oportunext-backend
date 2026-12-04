import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import {
  type AuthenticatedRequest,
  extractBearerToken,
  toActor,
} from './access-token.js';
import { IS_OPTIONAL_AUTH_KEY, IS_PUBLIC_KEY } from './decorators.js';

/**
 * Inbound adapter that turns the access token into an Actor. Only HS256 is
 * accepted, so unsigned (alg: none) or differently signed tokens are rejected.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request.headers.authorization);
    if (!token) {
      const isOptional = this.reflector.getAllAndOverride<boolean>(
        IS_OPTIONAL_AUTH_KEY,
        [context.getHandler(), context.getClass()],
      );
      if (isOptional) return true;
      throw new UnauthorizedException();
    }

    let payload: Record<string, unknown>;
    try {
      payload = await this.jwt.verifyAsync(token, { algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException();
    }

    const actor = toActor(payload);
    if (!actor) throw new UnauthorizedException();
    request.actor = actor;
    return true;
  }
}
