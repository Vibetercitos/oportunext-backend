import type { Actor } from '../../../shared/domain/actor.js';
import { OnboardingAccountPort } from './ports/onboarding-account.port.js';
import type { OrganizationRepositoryPort } from './ports/organization.repository.port.js';
import type { UserRepositoryPort } from './ports/user.repository.port.js';

export class OnboardingAccount extends OnboardingAccountPort {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly organizations: OrganizationRepositoryPort,
  ) {
    super();
  }

  async find(actor: Actor): Promise<Date | null> {
    if (actor.role === 'admin') return null;
    const user = await this.users.findById(actor.userId);
    if (!user?.isActive || user.role !== actor.role || user.organizationId !== actor.orgId) return null;
    if (actor.role === 'manager') {
      if (!actor.orgId || !(await this.organizations.findById(actor.orgId))?.isActive) return null;
    } else if (actor.orgId !== null) {
      return null;
    }
    return user.toProps().createdAt;
  }
}
