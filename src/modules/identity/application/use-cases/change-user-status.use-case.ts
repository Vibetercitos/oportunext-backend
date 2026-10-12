import type { Clock } from '../../../../shared/application/clock.port.js';
import type { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import { NotFoundError } from '../../../../shared/domain/application-error.js';
import type { RefreshTokenRepositoryPort } from '../ports/refresh-token.repository.port.js';
import type { UserRepositoryPort } from '../ports/user.repository.port.js';

export interface StatusChange {
  id: string;
  isActive: boolean;
}

/**
 * Activates or deactivates a volunteer or manager. Deactivating revokes the
 * account's sessions in the same transaction. Admin accounts answer as not
 * found, so the admin cannot lock themselves out.
 */
export class ChangeUserStatus {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly refreshTokens: RefreshTokenRepositoryPort,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  async execute(input: StatusChange): Promise<StatusChange> {
    const user = await this.users.findById(input.id);
    if (!user || user.isAdmin) throw new NotFoundError('User');

    await this.transactions.run(async () => {
      if (input.isActive) {
        user.activate();
      } else {
        user.deactivate();
        await this.refreshTokens.revokeAllForUsers([user.id], this.clock.now());
      }
      await this.users.update(user);
    });
    return { id: user.id, isActive: user.isActive };
  }
}
