import type { Role } from '../../../shared/domain/role.js';
import type { Organization } from '../domain/organization.js';
import type { User } from '../domain/user.js';

/** User data returned by login and GET /auth/me. */
export interface SessionUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  /** True for accounts created before names were asked for. */
  needsName: boolean;
  role: Role;
  organization: { id: string; name: string } | null;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export function toSessionUser(
  user: User,
  organization: Organization | null,
): SessionUser {
  return {
    id: user.id,
    email: user.email.value,
    firstName: user.firstName,
    lastName: user.lastName,
    needsName: user.needsName,
    role: user.role,
    organization: organization
      ? { id: organization.id, name: organization.name }
      : null,
  };
}
