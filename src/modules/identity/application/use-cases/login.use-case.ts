import { Email } from '../../domain/email.js';
import { InvalidCredentialsError } from '../../domain/errors.js';
import { resolveAccountAccess } from '../account-access.js';
import type { OrganizationRepositoryPort } from '../ports/organization.repository.port.js';
import type { PasswordHasherPort } from '../ports/password-hasher.port.js';
import type { UserRepositoryPort } from '../ports/user.repository.port.js';
import type { SessionIssuer } from '../session-issuer.js';
import {
  type SessionTokens,
  type SessionUser,
  toSessionUser,
} from '../session-user.js';

export interface LoginInput {
  email: string;
  password: string;
}

export type LoginResult = SessionTokens & { user: SessionUser };

/**
 * Wrong password, unknown email, inactive account, account without password
 * and inactive organization all fail with the same error.
 */
export class Login {
  constructor(
    private readonly users: UserRepositoryPort,
    private readonly organizations: OrganizationRepositoryPort,
    private readonly hasher: PasswordHasherPort,
    private readonly sessions: SessionIssuer,
  ) {}

  async execute(input: LoginInput): Promise<LoginResult> {
    const user = await this.users.findByEmail(Email.create(input.email));
    // Always compares, even without user, so timing does not reveal accounts.
    const passwordMatches = await this.hasher.verify(
      input.password,
      user?.passwordHash ?? null,
    );
    if (!user || !passwordMatches) throw new InvalidCredentialsError();

    const access = await resolveAccountAccess(user, this.organizations);
    if (!access.allowed) throw new InvalidCredentialsError();

    const tokens = await this.sessions.issue(user);
    return { ...tokens, user: toSessionUser(user, access.organization) };
  }
}
