import type { Request } from 'express';
import type { Actor } from '../domain/actor.js';
import { isRole, type Role } from '../domain/role.js';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

/** Claims of the access token: identifiers only, no personal data. */
export interface AccessTokenPayload {
  sub: string;
  role: Role;
  orgId?: string;
}

export type AuthenticatedRequest = Request & { actor?: Actor };

export function extractBearerToken(header: string | undefined): string | null {
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

/** Returns null when the verified payload does not have the expected shape. */
export function toActor(payload: Record<string, unknown>): Actor | null {
  const { sub, role, orgId } = payload;
  if (typeof sub !== 'string' || !isRole(role)) return null;
  if (orgId !== undefined && typeof orgId !== 'string') return null;
  return { userId: sub, role, orgId: orgId ?? null };
}
