import type { DataSource } from 'typeorm';
import { AccountActionToken } from '../src/modules/identity/domain/account-action-token.js';
import { PersonName } from '../src/modules/identity/domain/person-name.js';
import { Email } from '../src/modules/identity/domain/email.js';
import { EmailAlreadyRegisteredError } from '../src/modules/identity/domain/errors.js';
import { Organization } from '../src/modules/identity/domain/organization.js';
import { RefreshToken } from '../src/modules/identity/domain/refresh-token.js';
import { User } from '../src/modules/identity/domain/user.js';
import { TypeOrmAccountActionTokenRepository } from '../src/modules/identity/infrastructure/out/persistence/typeorm-account-action-token.repository.js';
import { TypeOrmOrganizationRepository } from '../src/modules/identity/infrastructure/out/persistence/typeorm-organization.repository.js';
import { TypeOrmRefreshTokenRepository } from '../src/modules/identity/infrastructure/out/persistence/typeorm-refresh-token.repository.js';
import { TypeOrmUserRepository } from '../src/modules/identity/infrastructure/out/persistence/typeorm-user.repository.js';
import { TypeOrmTransactionManager } from '../src/shared/infrastructure/typeorm-transaction-manager.js';
import {
  createTestDataSource,
  truncateIdentityTables,
} from './support/database.js';

const now = new Date('2026-10-12T10:00:00Z');

describe('Persistencia de identity (adaptadores TypeORM)', () => {
  let dataSource: DataSource;
  let users: TypeOrmUserRepository;
  let organizations: TypeOrmOrganizationRepository;
  let refreshTokens: TypeOrmRefreshTokenRepository;
  let actionTokens: TypeOrmAccountActionTokenRepository;
  let transactions: TypeOrmTransactionManager;

  const volunteer = (email: string) =>
    User.registerVolunteer({
      id: crypto.randomUUID(),
      email: Email.create(email),
      name: PersonName.create('Ana', 'Torres'),
      passwordHash: 'hash',
      consentVersion: '2026-10',
      now,
    });

  beforeAll(async () => {
    dataSource = await createTestDataSource().initialize();
    users = new TypeOrmUserRepository(dataSource);
    organizations = new TypeOrmOrganizationRepository(dataSource);
    refreshTokens = new TypeOrmRefreshTokenRepository(dataSource);
    actionTokens = new TypeOrmAccountActionTokenRepository(dataSource);
    transactions = new TypeOrmTransactionManager(dataSource);
  });

  beforeEach(async () => {
    await truncateIdentityTables(dataSource);
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  it('guarda y recupera un usuario con el mapper', async () => {
    const user = volunteer('ana@correo.com');
    await users.insert(user);

    const found = await users.findByEmail(Email.create('ANA@correo.com'));

    expect(found?.toProps()).toEqual(user.toProps());
  });

  it('dos registros simultáneos con el mismo correo: el índice único decide', async () => {
    const results = await Promise.allSettled([
      users.insert(volunteer('ana@correo.com')),
      users.insert(volunteer('ana@correo.com')),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((r) => r.status === 'rejected');
    expect(rejected?.reason).toBeInstanceOf(EmailAlreadyRegisteredError);
  });

  it('una transacción que falla no deja datos a medias', async () => {
    const organization = Organization.create({
      id: crypto.randomUUID(),
      name: 'Techo',
      now,
    });

    await expect(
      transactions.run(async () => {
        await organizations.insert(organization);
        throw new Error('fallo después de insertar');
      }),
    ).rejects.toThrow('fallo después de insertar');

    expect(await organizations.findById(organization.id)).toBeNull();
  });

  it('markReplaced: de dos rotaciones simultáneas solo una gana', async () => {
    const user = volunteer('ana@correo.com');
    await users.insert(user);
    const token = RefreshToken.issue({
      id: crypto.randomUUID(),
      userId: user.id,
      familyId: crypto.randomUUID(),
      tokenHash: 'a'.repeat(64),
      now,
    });
    await refreshTokens.insert(token);

    const results = await Promise.all([
      refreshTokens.markReplaced(token.id, now),
      refreshTokens.markReplaced(token.id, now),
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it('markUsed: un enlace solo se puede usar una vez', async () => {
    const user = volunteer('ana@correo.com');
    await users.insert(user);
    const token = AccountActionToken.issue({
      id: crypto.randomUUID(),
      userId: user.id,
      type: 'password_reset',
      tokenHash: 'b'.repeat(64),
      now,
    });
    await actionTokens.insert(token);

    const results = await Promise.all([
      actionTokens.markUsed(token.id, now),
      actionTokens.markUsed(token.id, now),
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);
    expect(
      (await actionTokens.findByHash('b'.repeat(64)))?.isUsableFor(
        'password_reset',
        now,
      ),
    ).toBe(false);
  });

  it('revokeAllForUsers revoca las sesiones de esos usuarios y no las de otros', async () => {
    const ana = volunteer('ana@correo.com');
    const luis = volunteer('luis@correo.com');
    await users.insert(ana);
    await users.insert(luis);
    for (const [user, hash] of [
      [ana, 'c'],
      [luis, 'd'],
    ] as const) {
      await refreshTokens.insert(
        RefreshToken.issue({
          id: crypto.randomUUID(),
          userId: user.id,
          familyId: crypto.randomUUID(),
          tokenHash: hash.repeat(64),
          now,
        }),
      );
    }

    await refreshTokens.revokeAllForUsers([ana.id], now);

    expect(
      (await refreshTokens.findByHash('c'.repeat(64)))?.evaluateUse(now),
    ).toBe('invalid');
    expect(
      (await refreshTokens.findByHash('d'.repeat(64)))?.evaluateUse(now),
    ).toBe('valid');
  });

  it('listados paginados: cuentas con su organización y organizaciones con sus gestores', async () => {
    const organization = Organization.create({
      id: crypto.randomUUID(),
      name: 'Techo',
      now,
    });
    await organizations.insert(organization);
    const manager = User.createManager({
      id: crypto.randomUUID(),
      email: Email.create('gestor@techo.org'),
      name: PersonName.create('Ana', 'Torres'),
      organizationId: organization.id,
      now,
    });
    await users.insert(manager);
    await users.insert(volunteer('ana@correo.com'));
    await users.insert(
      User.createAdmin({
        id: crypto.randomUUID(),
        email: Email.create('admin@oportunext.pe'),
        name: PersonName.create('Ana', 'Torres'),
        passwordHash: 'hash',
        now,
      }),
    );

    const accounts = await users.list({ page: 1, pageSize: 10 });
    const managers = await users.list({
      page: 1,
      pageSize: 10,
      role: 'manager',
    });
    const orgs = await organizations.list({ page: 1, pageSize: 10 });

    expect(accounts.total).toBe(2);
    expect(managers.items).toEqual([
      expect.objectContaining({
        email: 'gestor@techo.org',
        organization: { id: organization.id, name: 'Techo' },
      }),
    ]);
    expect(orgs.items).toEqual([
      expect.objectContaining({
        name: 'Techo',
        managers: [{ id: manager.id, email: 'gestor@techo.org', displayName: 'Ana Torres', isActive: true, pending: true }],
      }),
    ]);
    expect(await users.findManagerIdsByOrganization(organization.id)).toEqual([
      manager.id,
    ]);
  });
});
