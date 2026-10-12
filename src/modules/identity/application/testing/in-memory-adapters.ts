import { Clock } from '../../../../shared/application/clock.port.js';
import type {
  Page,
  PageQuery,
} from '../../../../shared/application/pagination.js';
import { TransactionManager } from '../../../../shared/application/transaction-manager.port.js';
import {
  AccountActionToken,
  type AccountActionType,
} from '../../domain/account-action-token.js';
import type { Email } from '../../domain/email.js';
import { EmailAlreadyRegisteredError } from '../../domain/errors.js';
import { Organization } from '../../domain/organization.js';
import { RefreshToken } from '../../domain/refresh-token.js';
import { User } from '../../domain/user.js';
import { AccountActionTokenRepositoryPort } from '../ports/account-action-token.repository.port.js';
import { MailSenderPort } from '../ports/mail-sender.port.js';
import {
  type OrganizationListItem,
  OrganizationRepositoryPort,
} from '../ports/organization.repository.port.js';
import { PasswordHasherPort } from '../ports/password-hasher.port.js';
import { RefreshTokenRepositoryPort } from '../ports/refresh-token.repository.port.js';
import {
  type AccessTokenClaims,
  type OpaqueToken,
  TokenServicePort,
} from '../ports/token-service.port.js';
import {
  type ListableRole,
  type UserListItem,
  UserRepositoryPort,
} from '../ports/user.repository.port.js';

function paginate<T>(items: T[], { page, pageSize }: PageQuery): Page<T> {
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    pageSize,
  };
}

export class FixedClock extends Clock {
  constructor(private current = new Date('2026-10-12T10:00:00Z')) {
    super();
  }

  now(): Date {
    return new Date(this.current);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}

/** No rollback: enough for use-case tests, the TypeORM adapter is tested e2e. */
export class ImmediateTransactionManager extends TransactionManager {
  run<T>(work: () => Promise<T>): Promise<T> {
    return work();
  }
}

export class InMemoryUserRepository extends UserRepositoryPort {
  readonly rows = new Map<string, User>();

  constructor(private readonly organizations?: InMemoryOrganizationRepository) {
    super();
  }

  async findById(id: string) {
    const user = this.rows.get(id);
    return user ? User.restore(user.toProps()) : null;
  }

  async findByEmail(email: Email) {
    const user = [...this.rows.values()].find((u) => u.email.equals(email));
    return user ? User.restore(user.toProps()) : null;
  }

  async existsByEmail(email: Email) {
    return (await this.findByEmail(email)) !== null;
  }

  async existsAdmin() {
    return [...this.rows.values()].some((u) => u.isAdmin);
  }

  async insert(user: User) {
    if (await this.existsByEmail(user.email))
      throw new EmailAlreadyRegisteredError();
    this.rows.set(user.id, User.restore(user.toProps()));
  }

  async update(user: User) {
    this.rows.set(user.id, User.restore(user.toProps()));
  }

  async findManagerIdsByOrganization(organizationId: string) {
    return [...this.rows.values()]
      .filter((u) => u.isManager && u.organizationId === organizationId)
      .map((u) => u.id);
  }

  async list(
    query: PageQuery & { role?: ListableRole },
  ): Promise<Page<UserListItem>> {
    const items = [...this.rows.values()]
      .filter((u) => !u.isAdmin && (!query.role || u.role === query.role))
      .map((u) => {
        const organization = u.organizationId
          ? this.organizations?.rows.get(u.organizationId)
          : undefined;
        return {
          id: u.id,
          email: u.email.value,
          role: u.role as ListableRole,
          isActive: u.isActive,
          organization: organization
            ? { id: organization.id, name: organization.name }
            : null,
          createdAt: u.toProps().createdAt,
        };
      });
    return paginate(items, query);
  }
}

export class InMemoryOrganizationRepository extends OrganizationRepositoryPort {
  readonly rows = new Map<string, Organization>();
  users?: InMemoryUserRepository;

  async findById(id: string) {
    const organization = this.rows.get(id);
    return organization ? Organization.restore(organization.toProps()) : null;
  }

  async insert(organization: Organization) {
    this.rows.set(
      organization.id,
      Organization.restore(organization.toProps()),
    );
  }

  async update(organization: Organization) {
    this.rows.set(
      organization.id,
      Organization.restore(organization.toProps()),
    );
  }

  async list(query: PageQuery): Promise<Page<OrganizationListItem>> {
    const items = [...this.rows.values()].map((o) => ({
      id: o.id,
      name: o.name,
      isActive: o.isActive,
      managers: [...(this.users?.rows.values() ?? [])]
        .filter((u) => u.organizationId === o.id)
        .map((u) => ({ id: u.id, email: u.email.value })),
      createdAt: o.toProps().createdAt,
    }));
    return paginate(items, query);
  }
}

export class InMemoryRefreshTokenRepository extends RefreshTokenRepositoryPort {
  readonly rows = new Map<string, RefreshToken>();

  private patch(
    id: string,
    changes: Partial<ReturnType<RefreshToken['toProps']>>,
  ) {
    const token = this.rows.get(id);
    if (token)
      this.rows.set(
        id,
        RefreshToken.restore({ ...token.toProps(), ...changes }),
      );
  }

  async insert(token: RefreshToken) {
    this.rows.set(token.id, RefreshToken.restore(token.toProps()));
  }

  async findByHash(tokenHash: string) {
    const token = [...this.rows.values()].find(
      (t) => t.toProps().tokenHash === tokenHash,
    );
    return token ? RefreshToken.restore(token.toProps()) : null;
  }

  async markReplaced(id: string, at: Date) {
    if (this.rows.get(id)?.toProps().replacedAt) return false;
    this.patch(id, { replacedAt: at });
    return true;
  }

  async revokeFamily(familyId: string, at: Date) {
    for (const token of this.rows.values()) {
      if (token.familyId === familyId && !token.toProps().revokedAt) {
        this.patch(token.id, { revokedAt: at });
      }
    }
  }

  async revokeAllForUsers(userIds: string[], at: Date) {
    for (const token of this.rows.values()) {
      if (userIds.includes(token.userId) && !token.toProps().revokedAt) {
        this.patch(token.id, { revokedAt: at });
      }
    }
  }

  activeFor(userId: string): RefreshToken[] {
    return [...this.rows.values()].filter(
      (t) => t.userId === userId && !t.toProps().revokedAt,
    );
  }
}

export class InMemoryAccountActionTokenRepository extends AccountActionTokenRepositoryPort {
  readonly rows = new Map<string, AccountActionToken>();

  async insert(token: AccountActionToken) {
    this.rows.set(token.id, AccountActionToken.restore(token.toProps()));
  }

  async findByHash(tokenHash: string) {
    const token = [...this.rows.values()].find(
      (t) => t.toProps().tokenHash === tokenHash,
    );
    return token ? AccountActionToken.restore(token.toProps()) : null;
  }

  async markUsed(id: string, at: Date) {
    const token = this.rows.get(id);
    if (!token || token.toProps().usedAt) return false;
    this.rows.set(
      id,
      AccountActionToken.restore({ ...token.toProps(), usedAt: at }),
    );
    return true;
  }

  async invalidateUnused(userId: string, type: AccountActionType, at: Date) {
    for (const token of this.rows.values()) {
      const props = token.toProps();
      if (props.userId === userId && props.type === type && !props.usedAt) {
        this.rows.set(
          token.id,
          AccountActionToken.restore({ ...props, usedAt: at }),
        );
      }
    }
  }
}

export class FakePasswordHasher extends PasswordHasherPort {
  verifiedWithoutHash = 0;

  async hash(plain: string) {
    return `hashed:${plain}`;
  }

  async verify(plain: string, hash: string | null) {
    if (hash === null) {
      this.verifiedWithoutHash++;
      return false;
    }
    return hash === `hashed:${plain}`;
  }
}

export class FakeTokenService extends TokenServicePort {
  private counter = 0;

  issueAccessToken(claims: AccessTokenClaims): string {
    return `access:${claims.userId}:${claims.role}:${claims.orgId ?? '-'}`;
  }

  generateOpaqueToken(): OpaqueToken {
    const value = `opaque-${++this.counter}`;
    return { value, hash: this.hashOpaqueToken(value) };
  }

  hashOpaqueToken(value: string): string {
    return `hash(${value})`;
  }
}

export interface SentMail {
  type: 'set_password' | 'password_reset';
  to: string;
  token: string;
}

export class FakeMailSender extends MailSenderPort {
  readonly sent: SentMail[] = [];
  failing = false;

  async sendSetPasswordLink(to: string, token: string) {
    this.sent.push({ type: 'set_password', to, token });
    if (this.failing) throw new Error('SMTP down');
  }

  async sendPasswordResetLink(to: string, token: string) {
    this.sent.push({ type: 'password_reset', to, token });
    if (this.failing) throw new Error('SMTP down');
  }

  async sendNotificationEmail(): Promise<void> {}

  lastTo(to: string): SentMail | undefined {
    return this.sent.filter((mail) => mail.to === to).at(-1);
  }
}
