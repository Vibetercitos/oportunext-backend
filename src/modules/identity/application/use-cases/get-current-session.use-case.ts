import type { Actor } from '../../../../shared/domain/actor.js';
import { UnauthenticatedError } from '../../../../shared/domain/application-error.js';
import type { OrganizationRepositoryPort } from '../ports/organization.repository.port.js';
import type { UserRepositoryPort } from '../ports/user.repository.port.js';
import { type SessionUser, toSessionUser } from '../session-user.js';

export class GetCurrentSession {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly organizations: OrganizationRepositoryPort,
  ) {}

  async execute(actor: Actor): Promise<SessionUser> {
    const user = await this.users.findById(actor.userId);
    if (!user) throw new UnauthenticatedError();

    const organization = user.organizationId
      ? await this.organizations.findById(user.organizationId)
      : null;
    return toSessionUser(user, organization);
  }
}
