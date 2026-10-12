import type { Clock } from '../../../shared/application/clock.port.js';
import type { TransactionManager } from '../../../shared/application/transaction-manager.port.js';
import type { AccountActionType } from '../domain/account-action-token.js';
import { InvalidOrExpiredLinkError } from '../domain/errors.js';
import { assertPasswordPolicy } from '../domain/password-policy.js';
import type { User } from '../domain/user.js';
import type { AccountActionTokenRepositoryPort } from './ports/account-action-token.repository.port.js';
import type { PasswordHasherPort } from './ports/password-hasher.port.js';
import type { TokenServicePort } from './ports/token-service.port.js';
import type { UserRepositoryPort } from './ports/user.repository.port.js';

/**
 * Sets a password from a single-use link. Shared by the first-password and
 * the password-reset use cases; `afterSet` runs in the same transaction.
 */
export class PasswordLinkRedeemer {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly actionTokens: AccountActionTokenRepositoryPort,
    private readonly hasher: PasswordHasherPort,
    private readonly tokens: TokenServicePort,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  async redeem(
    input: { token: string; password: string },
    type: AccountActionType,
    afterSet?: (user: User, now: Date) => Promise<void>,
  ): Promise<void> {
    assertPasswordPolicy(input.password);
    const now = this.clock.now();

    const stored = await this.actionTokens.findByHash(
      this.tokens.hashOpaqueToken(input.token),
    );
    if (!stored?.isUsableFor(type, now)) throw new InvalidOrExpiredLinkError();

    const user = await this.users.findById(stored.userId);
    if (!user) throw new InvalidOrExpiredLinkError();

    const passwordHash = await this.hasher.hash(input.password);
    await this.transactions.run(async () => {
      // Conditional update: of two simultaneous requests, only one wins.
      if (!(await this.actionTokens.markUsed(stored.id, now))) {
        throw new InvalidOrExpiredLinkError();
      }
      user.setPassword(passwordHash);
      await this.users.update(user);
      await afterSet?.(user, now);
    });
  }
}
