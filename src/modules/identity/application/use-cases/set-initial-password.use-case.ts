import type { PasswordLinkRedeemer } from '../password-link-redeemer.js';

/** First password of a manager account, from the 72-hour link. */
export class SetInitialPassword {
  constructor(private readonly redeemer: PasswordLinkRedeemer) {}

  execute(input: { token: string; password: string }): Promise<void> {
    return this.redeemer.redeem(input, 'set_password');
  }
}
