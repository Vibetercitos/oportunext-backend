import type { AccountName } from '../../domain/profile.js';

/**
 * Names of the account (identity module). The profile never writes `users`:
 * it reads and renames through this port.
 */
export abstract class AccountNamePort {
  abstract find(userId: string): Promise<AccountName | null>;
  /** Throws ValidationError with the registration rule. */
  abstract rename(userId: string, firstName: string, lastName: string): Promise<AccountName>;
}
