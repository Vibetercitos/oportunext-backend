import type { Clock } from '../../../../shared/application/clock.port.js';
import type { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import { AccountActionToken } from '../../domain/account-action-token.js';
import { Email } from '../../domain/email.js';
import type { AccountActionTokenRepositoryPort } from '../ports/account-action-token.repository.port.js';
import type { MailSenderPort } from '../ports/mail-sender.port.js';
import type { TokenServicePort } from '../ports/token-service.port.js';
import type { UserRepositoryPort } from '../ports/user.repository.port.js';

/**
 * Sends a recovery link only if an active account exists, but always ends the
 * same way. The email is sent without waiting, so the response time does not
 * reveal whether the account exists; the mail adapter logs failures.
 */
export class RequestPasswordReset {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly actionTokens: AccountActionTokenRepositoryPort,
    private readonly tokens: TokenServicePort,
    private readonly mailer: MailSenderPort,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  async execute(input: { email: string }): Promise<void> {
    const user = await this.users.findByEmail(Email.create(input.email));
    if (!user?.isActive) return;

    const now = this.clock.now();
    const link = this.tokens.generateOpaqueToken();
    await this.transactions.run(async () => {
      // Only the newest recovery link works.
      await this.actionTokens.invalidateUnused(user.id, 'password_reset', now);
      await this.actionTokens.insert(
        AccountActionToken.issue({
          id: crypto.randomUUID(),
          userId: user.id,
          type: 'password_reset',
          tokenHash: link.hash,
          now,
        }),
      );
    });

    void this.mailer
      .sendPasswordResetLink(user.email.value, link.value)
      .catch(() => undefined);
  }
}
