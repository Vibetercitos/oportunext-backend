import type { Actor } from '../../../../shared/domain/actor.js';
import type { AccountNames } from '../account-names.js';
import type { GetCurrentSession } from './get-current-session.use-case.js';
import type { SessionUser } from '../session-user.js';

/** PATCH /auth/me: any signed-in user changes their own names. */
export class RenameOwnAccount {
  constructor(
    private readonly names: AccountNames,
    private readonly session: GetCurrentSession,
  ) {}

  async execute(actor: Actor, input: { firstName: string; lastName: string }): Promise<SessionUser> {
    await this.names.rename(actor.userId, input.firstName, input.lastName);
    return this.session.execute(actor);
  }
}
