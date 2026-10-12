import type { Clock } from '../../../../shared/application/clock.port.js';
import type { AccountActionType } from '../../domain/account-action-token.js';
import { InvalidOrExpiredLinkError } from '../../domain/errors.js';
import type { AccountActionTokenRepositoryPort } from '../ports/account-action-token.repository.port.js';
import type { TokenServicePort } from '../ports/token-service.port.js';

/** Checks a link without using it, so the client does not ask for a password in vain. */
export class VerifyLink {
  constructor(
    private readonly actionTokens: AccountActionTokenRepositoryPort,
    private readonly tokens: TokenServicePort,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    token: string;
    type: AccountActionType;
  }): Promise<void> {
    const stored = await this.actionTokens.findByHash(
      this.tokens.hashOpaqueToken(input.token),
    );
    if (!stored?.isUsableFor(input.type, this.clock.now())) {
      throw new InvalidOrExpiredLinkError();
    }
  }
}
