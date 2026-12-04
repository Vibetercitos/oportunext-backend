import { Injectable } from '@nestjs/common';
import { AccountNamesPort } from '../../../../identity/application/ports/account-names.port.js';
import { AccountNamePort } from '../../../application/ports/account-name.port.js';
import type { AccountName } from '../../../domain/profile.js';

/** Delegates to the public names port of the identity module. */
@Injectable()
export class IdentityAccountName extends AccountNamePort {
  constructor(private readonly names: AccountNamesPort) {
    super();
  }

  find(userId: string): Promise<AccountName | null> {
    return this.names.find(userId);
  }

  rename(userId: string, firstName: string, lastName: string): Promise<AccountName> {
    return this.names.rename(userId, firstName, lastName);
  }
}
