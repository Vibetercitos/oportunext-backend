import type { Clock } from '../../../../shared/application/clock.port.js';
import type { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import { NotFoundError } from '../../../../shared/domain/application-error.js';
import type { OrganizationRepositoryPort } from '../ports/organization.repository.port.js';
import type { RefreshTokenRepositoryPort } from '../ports/refresh-token.repository.port.js';
import type { UserRepositoryPort } from '../ports/user.repository.port.js';
import type { StatusChange } from './change-user-status.use-case.js';

/**
 * Deactivating an organization revokes its managers' sessions in the same
 * transaction; login and refresh then reject them while it stays inactive.
 */
export class ChangeOrganizationStatus {
  constructor(
    private readonly organizations: OrganizationRepositoryPort,
    private readonly users: UserRepositoryPort,
    private readonly refreshTokens: RefreshTokenRepositoryPort,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  async execute(input: StatusChange): Promise<StatusChange> {
    const organization = await this.organizations.findById(input.id);
    if (!organization) throw new NotFoundError('Organization');

    await this.transactions.run(async () => {
      if (input.isActive) {
        organization.activate();
      } else {
        organization.deactivate();
        const managerIds = await this.users.findManagerIdsByOrganization(
          organization.id,
        );
        await this.refreshTokens.revokeAllForUsers(
          managerIds,
          this.clock.now(),
        );
      }
      await this.organizations.update(organization);
    });
    return { id: organization.id, isActive: organization.isActive };
  }
}
