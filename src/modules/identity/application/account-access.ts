import type { Organization } from '../domain/organization.js';
import type { User } from '../domain/user.js';
import type { OrganizationRepositoryPort } from './ports/organization.repository.port.js';

export type AccountAccess =
  { allowed: true; organization: Organization | null } | { allowed: false };

/**
 * An account can sign in or renew its session when it is active and, for a
 * manager, its organization is active too. Login and refresh share this rule.
 */
export async function resolveAccountAccess(
  user: User,
  organizations: OrganizationRepositoryPort,
): Promise<AccountAccess> {
  if (!user.isActive) return { allowed: false };
  if (!user.isManager) return { allowed: true, organization: null };

  const organization = user.organizationId
    ? await organizations.findById(user.organizationId)
    : null;
  return organization?.isActive
    ? { allowed: true, organization }
    : { allowed: false };
}
