export interface AccountName {
  firstName: string | null;
  lastName: string | null;
}

/**
 * Public port of the names of an account. Other modules (the profile) read
 * and change names only through it, never by writing `users`.
 */
export abstract class AccountNamesPort {
  abstract find(userId: string): Promise<AccountName | null>;
  /** Validates with the registration rule; throws ValidationError otherwise. */
  abstract rename(userId: string, firstName: string, lastName: string): Promise<AccountName>;
}
