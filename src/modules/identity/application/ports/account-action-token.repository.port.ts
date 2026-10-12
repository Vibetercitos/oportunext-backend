import type {
  AccountActionToken,
  AccountActionType,
} from '../../domain/account-action-token.js';

export abstract class AccountActionTokenRepositoryPort {
  abstract insert(token: AccountActionToken): Promise<void>;
  abstract findByHash(tokenHash: string): Promise<AccountActionToken | null>;
  /** Marks the token as used only if it was unused. Returns false otherwise. */
  abstract markUsed(id: string, at: Date): Promise<boolean>;
  /** Invalidates the unused tokens of a user, so only the newest link works. */
  abstract invalidateUnused(
    userId: string,
    type: AccountActionType,
    at: Date,
  ): Promise<void>;
}
