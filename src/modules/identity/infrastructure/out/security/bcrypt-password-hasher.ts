import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import { PasswordHasherPort } from '../../../application/ports/password-hasher.port.js';

const CURRENT_PREFIX = 'v2:';
const digest = (plain: string) => createHash('sha256').update(plain, 'utf8').digest('hex');

/**
 * bcrypt through bcryptjs (pure JavaScript, no native binding to build in the
 * Docker image). Cost 12 in production, about 300 ms per operation.
 */
export class BcryptPasswordHasher extends PasswordHasherPort {
  private dummyHash?: Promise<string>;

  constructor(private readonly cost: number) {
    super();
  }

  hash(plain: string): Promise<string> {
    return bcrypt.hash(digest(plain), this.cost).then((hash) => `${CURRENT_PREFIX}${hash}`);
  }

  async verify(plain: string, hash: string | null): Promise<boolean> {
    if (hash === null) {
      // Same work as a real comparison, so timing does not reveal the account.
      this.dummyHash ??= bcrypt.hash('dummy-password-for-timing', this.cost);
      await bcrypt.compare(plain, await this.dummyHash);
      return false;
    }
    if (hash.startsWith(CURRENT_PREFIX)) return bcrypt.compare(digest(plain), hash.slice(CURRENT_PREFIX.length));
    return bcrypt.compare(plain, hash);
  }
}
