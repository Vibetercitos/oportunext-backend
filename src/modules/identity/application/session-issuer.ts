import type { Clock } from '../../../shared/application/clock.port.js';
import { RefreshToken } from '../domain/refresh-token.js';
import type { User } from '../domain/user.js';
import type { RefreshTokenRepositoryPort } from './ports/refresh-token.repository.port.js';
import type { TokenServicePort } from './ports/token-service.port.js';
import type { SessionTokens } from './session-user.js';

/** Issues an access token and a refresh token in a session family. */
export class SessionIssuer {
  constructor(
    private readonly refreshTokens: RefreshTokenRepositoryPort,
    private readonly tokens: TokenServicePort,
    private readonly clock: Clock,
  ) {}

  /** Without familyId it starts a new session (login). */
  async issue(
    user: User,
    familyId: string = crypto.randomUUID(),
  ): Promise<SessionTokens> {
    const refreshToken = this.tokens.generateOpaqueToken();
    await this.refreshTokens.insert(
      RefreshToken.issue({
        id: crypto.randomUUID(),
        userId: user.id,
        familyId,
        tokenHash: refreshToken.hash,
        now: this.clock.now(),
      }),
    );

    return {
      accessToken: this.tokens.issueAccessToken({
        userId: user.id,
        role: user.role,
        orgId: user.organizationId,
      }),
      refreshToken: refreshToken.value,
    };
  }
}
