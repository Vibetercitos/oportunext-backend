import type { DataSource } from 'typeorm';
import { TypeOrmTransactionManager } from '../src/shared/infrastructure/typeorm-transaction-manager.js';
import { TypeOrmOnboardingRepository } from '../src/modules/onboarding/infrastructure/out/typeorm-onboarding.repository.js';
import { transition, type OnboardingScope } from '../src/modules/onboarding/domain/onboarding.js';
import { createTestDataSource } from './support/database.js';
import { createIdentityTestApp, register, login, type IdentityTestApp } from './support/identity.js';

describe('Persistencia de onboarding', () => {
  let source: DataSource;
  let app: IdentityTestApp;
  let repository: TypeOrmOnboardingRepository;
  let scope: OnboardingScope;
  const input = { now: new Date(), welcomeEnabled: true, milestone: true };

  beforeAll(async () => {
    source = await createTestDataSource().initialize();
    app = await createIdentityTestApp();
    repository = new TypeOrmOnboardingRepository(source, new TypeOrmTransactionManager(source));
  });
  beforeEach(async () => {
    await app.reset();
    const email = 'onboarding@ejemplo.pe';
    await register(app, email).expect(201);
    const { user } = await login(app, email);
    scope = { role: 'volunteer', orgId: null, userId: user.id };
  });
  afterAll(async () => {
    await app?.app.close();
    await source?.destroy();
  });

  it('permite una sola reserva y el índice impide duplicados', async () => {
    const reserve = () => repository.update(scope, async (current) => {
      const { progress, welcomeGranted } = transition(current, 'volunteer', 'claim_welcome', input);
      return { progress, result: welcomeGranted };
    });
    expect((await Promise.all([reserve(), reserve()])).sort()).toEqual([false, true]);
    await expect(source.query("INSERT INTO onboarding_progress (id,user_id,role) VALUES ($1,$2,'volunteer')", [crypto.randomUUID(), scope.userId])).rejects.toMatchObject({ code: '23505' });
  });

  it('separa ámbitos de gestor y revierte pasos y finalización juntos', async () => {
    const first = crypto.randomUUID();
    const second = crypto.randomUUID();
    await source.query('INSERT INTO organizations (id, name, created_at) VALUES ($1, $2, now()), ($3, $4, now())', [first, 'Primera', second, 'Segunda']);
    for (const orgId of [first, second]) {
      await source.query("INSERT INTO onboarding_progress (id,user_id,role,organization_id) VALUES ($1,$2,'manager',$3)", [crypto.randomUUID(), scope.userId, orgId]);
    }
    const transactions = new TypeOrmTransactionManager(source);
    await repository.update(scope, async (current) => ({ progress: transition(current, 'volunteer', 'start', input).progress, result: undefined }));
    await expect(transactions.run(async () => {
      await repository.update(scope, async (current) => ({ progress: transition(current, 'volunteer', 'explore', input).progress, result: undefined }));
      throw new Error('rollback');
    })).rejects.toThrow('rollback');
    expect(await repository.find(scope)).toMatchObject({ status: 'in_progress', secondary: 'pending', completedAt: null });
  });
});
