import { DataSource } from 'typeorm';
import { ADMIN, bearer, createIdentityTestApp, login, register, seedAdmin, type IdentityTestApp, type Session } from './support/identity.js';
import { adminAndManager } from './support/opportunity.js';

describe('API de onboarding', () => {
  let app: IdentityTestApp;
  const base = '/onboarding/me';
  const read = (session: Session) => app.http().get(base).set('Authorization', bearer(session));
  const act = (session: Session, action: string) => app.http().post(`${base}/actions`).set('Authorization', bearer(session)).send({ action });

  beforeAll(async () => {
    process.env.ONBOARDING_WELCOME_FROM = '2026-01-01T00:00:00Z';
    app = await createIdentityTestApp();
  });
  beforeEach(async () => app.reset());
  afterAll(async () => { await app?.app.close(); delete process.env.ONBOARDING_WELCOME_FROM; });

  async function volunteer(email = 'ana@ejemplo.pe') {
    await register(app, email).expect(201);
    return login(app, email);
  }

  it('consulta sin escribir, protege por rol y valida el contrato', async () => {
    const account = await volunteer();
    await app.http().get(base).expect(401);
    await seedAdmin(app);
    await read(await login(app, ADMIN.email, ADMIN.password)).expect(403);
    await act(account, 'unknown').expect(400);
    await app.http().post(`${base}/actions`).set('Authorization', bearer(account))
      .send({ action: 'start', userId: account.user.id }).expect(400);
    await act(account, 'review_organization').expect(403);
    const initial = await read(account).expect(200);
    expect(initial.body).toEqual({ role: 'volunteer', status: 'not_started', welcomeEligible: true,
      tourStep: 0, tourPaused: true, tourFinished: false,
      completionPending: false, steps: { volunteer_profile: 'pending', explore_opportunities: 'pending' } });
    const db = app.app.get(DataSource);
    expect(await db.query('SELECT id FROM onboarding_progress')).toEqual([]);
    expect((await act(account, 'claim_welcome').expect(200)).body.welcomeGranted).toBe(true);
    expect((await act(account, 'claim_welcome').expect(200)).body.welcomeGranted).toBe(false);
    expect((await act(account, 'start').expect(200)).body).not.toHaveProperty('welcomeGranted');
    await act(account, 'explore').expect(200);
    await act(account, 'dismiss').expect(200);
    expect((await act(await login(app, account.user.email), 'resume').expect(200)).body.steps.explore_opportunities).toBe('completed');
    const old = await volunteer('previa@ejemplo.pe');
    await db.query("UPDATE users SET created_at = '2025-01-01T00:00:00Z' WHERE id = $1", [old.user.id]);
    expect((await read(old).expect(200)).body.welcomeEligible).toBe(false);
    expect((await act(old, 'start').expect(200)).body.steps.explore_opportunities).toBe('pending');
  });

  it('reconoce únicamente un borrador de la organización del gestor', async () => {
    const { manager } = await adminAndManager(app);
    const { manager: other } = await adminAndManager(app, 'otro@ejemplo.pe', 'Otra organización');
    await act(manager, 'start').expect(200);
    await act(manager, 'skip_organization_review').expect(200);
    await app.http().post('/opportunities').set('Authorization', bearer(manager)).send({ title: 'Borrador local' }).expect(201);
    expect((await act(manager, 'reconcile').expect(200)).body).toEqual({ role: 'manager', status: 'completed', welcomeEligible: false, completionPending: true,
      tourStep: 0, tourPaused: true, tourFinished: false,
      steps: { organization_profile: 'omitted', first_opportunity: 'completed' } });
    expect((await act(other, 'start').expect(200)).body.steps.first_opportunity).toBe('pending');
    expect((await act(manager, 'acknowledge_completion').expect(200)).body.completionPending).toBe(false);
  });

  it('persiste el paso guiado entre sesiones sin completar los hitos de negocio', async () => {
    const account = await volunteer();
    await act(account, 'tour_resume').expect(200);
    await act(account, 'tour_next').expect(200);
    await act(account, 'tour_pause').expect(200);
    expect((await read(await login(app, account.user.email)).expect(200)).body).toMatchObject({
      tourStep: 1, tourPaused: true, tourFinished: false,
      steps: { volunteer_profile: 'pending', explore_opportunities: 'pending' },
    });
    await act(account, 'tour_resume').expect(200);
    await act(account, 'tour_next').expect(200);
    await act(account, 'tour_next').expect(200);
    await act(account, 'tour_finish').expect(200);
    expect((await read(account).expect(200)).body).toMatchObject({ tourStep: 3, tourFinished: true });
  });
});
