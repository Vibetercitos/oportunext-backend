import { PasswordLinkRedeemer } from '../password-link-redeemer.js';
import { AuditLogPort, type AuditEventInput } from '../../../audit/application/ports/audit-log.port.js';
import { SessionIssuer } from '../session-issuer.js';
import { ChangeOrganizationStatus } from '../use-cases/change-organization-status.use-case.js';
import { ChangeUserStatus } from '../use-cases/change-user-status.use-case.js';
import { CreateOrganization } from '../use-cases/create-organization.use-case.js';
import { GetCurrentSession } from '../use-cases/get-current-session.use-case.js';
import { ListOrganizations } from '../use-cases/list-organizations.use-case.js';
import { ListUsers } from '../use-cases/list-users.use-case.js';
import { Login } from '../use-cases/login.use-case.js';
import { Logout } from '../use-cases/logout.use-case.js';
import { RefreshSession } from '../use-cases/refresh-session.use-case.js';
import { RegisterVolunteer } from '../use-cases/register-volunteer.use-case.js';
import { RequestPasswordReset } from '../use-cases/request-password-reset.use-case.js';
import { ResetPassword } from '../use-cases/reset-password.use-case.js';
import { SeedFirstAdmin } from '../use-cases/seed-first-admin.use-case.js';
import { SetInitialPassword } from '../use-cases/set-initial-password.use-case.js';
import { VerifyLink } from '../use-cases/verify-link.use-case.js';
import {
  FakeMailSender,
  FakePasswordHasher,
  FakeTokenService,
  FixedClock,
  ImmediateTransactionManager,
  InMemoryAccountActionTokenRepository,
  InMemoryOrganizationRepository,
  InMemoryRefreshTokenRepository,
  InMemoryUserRepository,
} from './in-memory-adapters.js';

export const CONSENT_VERSION = '2026-10';
export const PASSWORD = 'Contrasena-segura1!';

class InMemoryAuditLog extends AuditLogPort {
  readonly events: AuditEventInput[] = [];
  async record(input: AuditEventInput) {
    this.events.push(input);
    return { ...input, id: crypto.randomUUID(), occurredAt: new Date(), metadata: input.metadata ?? {} };
  }
  async listForUser(_userId: string, page: number, pageSize: number) {
    return { items: [], total: 0, page, pageSize };
  }
}

/** Every identity use case wired to in-memory adapters, like the Nest module. */
export function createIdentityHarness() {
  const clock = new FixedClock();
  const organizations = new InMemoryOrganizationRepository();
  const users = new InMemoryUserRepository(organizations);
  organizations.users = users;
  const refreshTokens = new InMemoryRefreshTokenRepository();
  const actionTokens = new InMemoryAccountActionTokenRepository();
  const hasher = new FakePasswordHasher();
  const tokens = new FakeTokenService();
  const mailer = new FakeMailSender();
  const transactions = new ImmediateTransactionManager();
  const audit = new InMemoryAuditLog();
  const sessions = new SessionIssuer(refreshTokens, tokens, clock);
  const redeemer = new PasswordLinkRedeemer(
    users,
    actionTokens,
    hasher,
    tokens,
    transactions,
    clock,
  );

  return {
    clock,
    users,
    organizations,
    refreshTokens,
    actionTokens,
    hasher,
    tokens,
    mailer,
    audit,
    registerVolunteer: new RegisterVolunteer(
      users,
      hasher,
      clock,
      CONSENT_VERSION,
    ),
    login: new Login(users, organizations, hasher, sessions),
    refreshSession: new RefreshSession(
      users,
      organizations,
      refreshTokens,
      tokens,
      sessions,
      transactions,
      clock,
    ),
    logout: new Logout(refreshTokens, tokens, clock),
    getCurrentSession: new GetCurrentSession(users, organizations),
    verifyLink: new VerifyLink(actionTokens, tokens, clock),
    setInitialPassword: new SetInitialPassword(redeemer),
    requestPasswordReset: new RequestPasswordReset(
      users,
      actionTokens,
      tokens,
      mailer,
      transactions,
      clock,
    ),
    resetPassword: new ResetPassword(redeemer, refreshTokens),
    listUsers: new ListUsers(users),
    changeUserStatus: new ChangeUserStatus(
      users,
      refreshTokens,
      transactions,
      clock,
      audit,
    ),
    seedFirstAdmin: new SeedFirstAdmin(users, hasher, clock),
    createOrganization: new CreateOrganization(
      organizations,
      users,
      actionTokens,
      tokens,
      mailer,
      transactions,
      clock,
    ),
    listOrganizations: new ListOrganizations(organizations),
    changeOrganizationStatus: new ChangeOrganizationStatus(
      organizations,
      users,
      refreshTokens,
      transactions,
      clock,
      audit,
    ),
  };
}

export type IdentityHarness = ReturnType<typeof createIdentityHarness>;

/** Registers a volunteer with the default password. */
export async function registerVolunteer(h: IdentityHarness, email: string) {
  await h.registerVolunteer.execute({
    firstName: 'Ana',
    lastName: 'Torres',
    email,
    password: PASSWORD,
    consentAccepted: true,
    consentVersion: CONSENT_VERSION,
  });
}

/** Creates an organization and lets its manager define the password. */
export async function createManager(h: IdentityHarness, email: string) {
  const organization = await h.createOrganization.execute({
    name: 'Techo Perú',
    managerEmail: email,
    managerFirstName: 'Gestor',
    managerLastName: 'Pérez',
  });
  const link = h.mailer.lastTo(email);
  await h.setInitialPassword.execute({
    token: link!.token,
    password: PASSWORD,
  });
  return organization;
}
