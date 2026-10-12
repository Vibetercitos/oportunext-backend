import type { Clock } from '../../../../shared/application/clock.port.js';
import type { RefreshTokenRepositoryPort } from '../ports/refresh-token.repository.port.js';
import type { TokenServicePort } from '../ports/token-service.port.js';

/**
 * Closes the session of a refresh token by revoking its whole family, so an
 * older token of the same session inside the grace window cannot renew it.
 * Idempotent: an unknown or revoked token is not an error.
 */
export class Logout {
  constructor(
    private readonly refreshTokens: RefreshTokenRepositoryPort,
    private readonly tokens: TokenServicePort,
    private readonly clock: Clock,
  ) {}

  async execute(input: { refreshToken: string }): Promise<void> {
    const stored = await this.refreshTokens.findByHash(
      this.tokens.hashOpaqueToken(input.refreshToken),
    );
    if (stored) {
      await this.refreshTokens.revokeFamily(stored.familyId, this.clock.now());
    }
  }
}
