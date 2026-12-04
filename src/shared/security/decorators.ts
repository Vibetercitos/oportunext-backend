import {
  createParamDecorator,
  type ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Actor } from '../domain/actor.js';
import type { Role } from '../domain/role.js';
import type { AuthenticatedRequest } from './access-token.js';

export const IS_PUBLIC_KEY = 'security:isPublic';
export const IS_OPTIONAL_AUTH_KEY = 'security:isOptionalAuth';
export const ROLES_KEY = 'security:roles';
export const RATE_LIMIT_KEY = 'security:rateLimit';
export const SKIP_RATE_LIMIT_KEY = 'security:skipRateLimit';

/** Every endpoint is private unless marked with @Public(). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Open to anonymous visitors, who get no Actor. A request with a token still
 * gets its Actor, and an invalid token is still a 401 so the client refreshes.
 */
export const OptionalAuth = () => SetMetadata(IS_OPTIONAL_AUTH_KEY, true);

/** Restricts an endpoint to the given roles. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const RATE_LIMIT_POLICIES = [
  'register',
  'login',
  'refresh',
  'forgotPassword',
  'passwordLink',
  'geocode',
] as const;

export type RateLimitPolicy = (typeof RATE_LIMIT_POLICIES)[number];

/** Applies one of the configured rate limits to an endpoint. */
export const RateLimit = (policy: RateLimitPolicy) =>
  SetMetadata(RATE_LIMIT_KEY, policy);

/** Reserved for health probes, which must remain available under load. */
export const SkipRateLimit = () => SetMetadata(SKIP_RATE_LIMIT_KEY, true);

/** Injects the authenticated Actor built by the JwtAuthGuard. */
export const CurrentActor = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Actor | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().actor,
);
