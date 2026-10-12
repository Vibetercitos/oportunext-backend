import type { PasswordLinkRedeemer } from '../password-link-redeemer.js';
import type { RefreshTokenRepositoryPort } from '../ports/refresh-token.repository.port.js';

/** New password from the 30-minute recovery link; closes every session. */
export class ResetPassword {
  constructor(
    private readonly redeemer: PasswordLinkRedeemer,
    private readonly refreshTokens: RefreshTokenRepositoryPort,
  ) {}

  execute(input: { token: string; password: string }): Promise<void> {
    return this.redeemer.redeem(input, 'password_reset', (user, now) =>
      this.refreshTokens.revokeAllForUsers([user.id], now),
    );
  }
}
