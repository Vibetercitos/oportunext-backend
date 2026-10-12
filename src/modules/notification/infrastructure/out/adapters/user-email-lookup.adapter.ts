import { Inject, Injectable } from '@nestjs/common';
import { UserRepositoryPort } from '../../../../identity/application/ports/user.repository.port.js';
import type { UserEmailLookupPort } from '../../../application/ports/user-email-lookup.port.js';

@Injectable()
export class UserEmailLookupAdapter implements UserEmailLookupPort {
  constructor(
    @Inject(UserRepositoryPort) private readonly userRepo: UserRepositoryPort,
  ) {}

  async findEmailByUserId(userId: string): Promise<string | null> {
    const user = await this.userRepo.findById(userId);
    return user ? user.email.value : null;
  }
}
