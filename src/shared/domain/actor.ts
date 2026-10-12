import type { Role } from './role.js';

/**
 * Authenticated user as seen by the use cases. Built from the access token by
 * the security module; use cases never read the token themselves.
 */
export interface Actor {
  userId: string;
  role: Role;
  /** Organization of a manager; null for volunteers and admins. */
  orgId: string | null;
}
