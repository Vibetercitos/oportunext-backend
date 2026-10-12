import type { Clock } from '../../../../shared/application/clock.port.js';
import { Email } from '../../domain/email.js';
import { EmailAlreadyRegisteredError } from '../../domain/errors.js';
import { assertPasswordPolicy } from '../../domain/password-policy.js';
import { User } from '../../domain/user.js';
import type { PasswordHasherPort } from '../ports/password-hasher.port.js';
import type { UserRepositoryPort } from '../ports/user.repository.port.js';

/** Deploy seed: creates the first admin once; later runs change nothing. */
export class SeedFirstAdmin {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly hasher: PasswordHasherPort,
    private readonly clock: Clock,
  ) {}

  async execute(input: {
    email: string;
    password: string;
  }): Promise<{ created: boolean }> {
    if (await this.users.existsAdmin()) return { created: false };

    const email = Email.create(input.email, 'ADMIN_EMAIL');
    assertPasswordPolicy(input.password, 'ADMIN_PASSWORD');
    if (await this.users.existsByEmail(email)) {
      throw new EmailAlreadyRegisteredError();
    }

    await this.users.insert(
      User.createAdmin({
        id: crypto.randomUUID(),
        email,
        passwordHash: await this.hasher.hash(input.password),
        now: this.clock.now(),
      }),
    );
    return { created: true };
  }
}
