import type { Clock } from '../../../../shared/application/clock.port.js';
import { ValidationError } from '../../../../shared/domain/application-error.js';
import { Email } from '../../domain/email.js';
import {
  ConsentVersionMismatchError,
  EmailAlreadyRegisteredError,
} from '../../domain/errors.js';
import { assertPasswordPolicy } from '../../domain/password-policy.js';
import { PersonName } from '../../domain/person-name.js';
import { User } from '../../domain/user.js';
import type { PasswordHasherPort } from '../ports/password-hasher.port.js';
import type { UserRepositoryPort } from '../ports/user.repository.port.js';

export interface RegisterVolunteerInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  consentAccepted: boolean;
  consentVersion: string;
}

/** Creates a volunteer account. Registering does not sign in. */
export class RegisterVolunteer {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly hasher: PasswordHasherPort,
    private readonly clock: Clock,
    private readonly currentConsentVersion: string,
  ) {}

  async execute(input: RegisterVolunteerInput): Promise<void> {
    if (!input.consentAccepted) {
      throw new ValidationError([
        { field: 'consentAccepted', message: 'Consent must be accepted' },
      ]);
    }
    const name = PersonName.create(input.firstName, input.lastName);
    const email = Email.create(input.email);
    assertPasswordPolicy(input.password);
    if (input.consentVersion !== this.currentConsentVersion) {
      throw new ConsentVersionMismatchError();
    }
    if (await this.users.existsByEmail(email)) {
      throw new EmailAlreadyRegisteredError();
    }

    await this.users.insert(
      User.registerVolunteer({
        id: crypto.randomUUID(),
        email,
        name,
        passwordHash: await this.hasher.hash(input.password),
        consentVersion: input.consentVersion,
        now: this.clock.now(),
      }),
    );
  }
}
