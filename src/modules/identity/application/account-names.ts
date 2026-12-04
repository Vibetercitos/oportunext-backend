import { UnauthenticatedError } from '../../../shared/domain/application-error.js';
import { PersonName } from '../domain/person-name.js';
import { type AccountName, AccountNamesPort } from './ports/account-names.port.js';
import type { UserRepositoryPort } from './ports/user.repository.port.js';

export type { AccountName } from './ports/account-names.port.js';

/** Implements the public names port with the identity repository. */
export class AccountNames extends AccountNamesPort {
  constructor(private readonly users: UserRepositoryPort) {
    super();
  }

  async find(userId: string): Promise<AccountName | null> {
    const user = await this.users.findById(userId);
    return user ? { firstName: user.firstName, lastName: user.lastName } : null;
  }

  async rename(userId: string, firstName: string, lastName: string): Promise<AccountName> {
    const user = await this.users.findById(userId);
    if (!user) throw new UnauthenticatedError();
    user.rename(PersonName.create(firstName, lastName));
    await this.users.update(user);
    return { firstName: user.firstName, lastName: user.lastName };
  }
}
