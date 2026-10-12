import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import bcrypt from 'bcryptjs';
import type { Env } from '../../../../../shared/config/env.js';
import { PasswordHasherPort } from '../../../application/ports/password-hasher.port.js';

/**
 * bcrypt through bcryptjs (pure JavaScript, no native binding to build in the
 * Docker image). Cost 12 in production, about 300 ms per operation.
 */
@Injectable()
export class BcryptPasswordHasher extends PasswordHasherPort {
  private readonly cost: number;
  private dummyHash?: Promise<string>;

  constructor(config: ConfigService<Env, true>) {
    super();
    this.cost = config.get('BCRYPT_COST', { infer: true });
  }

  hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, this.cost);
  }

  async verify(plain: string, hash: string | null): Promise<boolean> {
    if (hash === null) {
      // Same work as a real comparison, so timing does not reveal the account.
      this.dummyHash ??= bcrypt.hash('dummy-password-for-timing', this.cost);
      await bcrypt.compare(plain, await this.dummyHash);
      return false;
    }
    return bcrypt.compare(plain, hash);
  }
}
