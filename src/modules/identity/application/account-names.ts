import { UnauthenticatedError } from '../../../shared/domain/application-error.js';
import { PersonName } from '../domain/person-name.js';
import type { UserRepositoryPort } from './ports/user.repository.port.js';

export interface AccountName {
  firstName: string | null;
  lastName: string | null;
}

/**
 * Public port of the names of an account. Other modules (the profile) read
 * and change names only through it, never by writing `users`.
 */
export class AccountNames {
  constructor(private readonly users: UserRepositoryPort) {}

  async find(userId: string): Promise<AccountName | null> {
    const user = await this.users.findById(userId);
    return user ? { firstName: user.firstName, lastName: user.lastName } : null;
  }

  /** Validates with the registration rule; throws ValidationError otherwise. */
  async rename(userId: string, firstName: string, lastName: string): Promise<AccountName> {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthenticatedError();
    user.rename(PersonName.create(firstName, lastName));
    await this.users.update(user);
    return { firstName: user.firstName, lastName: user.lastName };
  }
}
