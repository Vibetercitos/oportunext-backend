import type { Clock } from '../../../../shared/application/clock.port.js';
import type { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import { InvalidRefreshTokenError } from '../../domain/errors.js';
import { resolveAccountAccess } from '../account-access.js';
import type { OrganizationRepositoryPort } from '../ports/organization.repository.port.js';
import type { RefreshTokenRepositoryPort } from '../ports/refresh-token.repository.port.js';
import type { TokenServicePort } from '../ports/token-service.port.js';
import type { UserRepositoryPort } from '../ports/user.repository.port.js';
import type { SessionIssuer } from '../session-issuer.js';
import type { SessionTokens } from '../session-user.js';

/**
 * Rotates the refresh token within its family and checks the account again.
 * Reusing a replaced token after the 30-second grace revokes every session of
 * the account.
 */
export class RefreshSession {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly organizations: OrganizationRepositoryPort,
    private readonly refreshTokens: RefreshTokenRepositoryPort,
    private readonly tokens: TokenServicePort,
    private readonly sessions: SessionIssuer,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  async execute(input: { refreshToken: string }): Promise<SessionTokens> {
    const now = this.clock.now();
    const stored = await this.refreshTokens.findByHash(
      this.tokens.hashOpaqueToken(input.refreshToken),
    );
    if (!stored) throw new InvalidRefreshTokenError();

    const use = stored.evaluateUse(now);
    if (use === 'invalid') throw new InvalidRefreshTokenError();
    if (use === 'reuse_detected') {
      await this.refreshTokens.revokeAllForUsers([stored.userId], now);
      throw new InvalidRefreshTokenError();
    }

    const user = await this.users.findById(stored.userId);
    const access = user
      ? await resolveAccountAccess(user, this.organizations)
      : { allowed: false as const };
    if (!user || !access.allowed) {
      await this.refreshTokens.revokeFamily(stored.familyId, now);
      throw new InvalidRefreshTokenError();
    }

    return this.transactions.run(async () => {
      // If a concurrent request rotated it first, the token is now inside the
      // grace window, so issuing another one is still correct.
      if (use === 'valid') {
        await this.refreshTokens.markReplaced(stored.id, now);
      }
      return this.sessions.issue(user, stored.familyId);
    });
  }
}
