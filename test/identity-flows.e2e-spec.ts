import { FixedClock } from '../src/modules/identity/application/testing/in-memory-adapters.js';
import {
  ADMIN,
  bearer,
  createIdentityTestApp,
  createManager,
  type IdentityTestApp,
  login,
  PASSWORD,
  register,
  seedAdmin,
} from './support/identity.js';

function decodePayload(accessToken: string): Record<string, unknown> {
  const [, payload] = accessToken.split('.');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
}

/** End-to-end flows of tasks.md, group 9. */
describe('Flujos de identity (e2e)', () => {
  const clock = new FixedClock(new Date());
  let t: IdentityTestApp;

  const refresh = (refreshToken: string) =>
    t.http().post('/auth/refresh').send({ refreshToken });

  beforeAll(async () => {
    t = await createIdentityTestApp({ clock });
  });

  beforeEach(async () => {
    await t.reset();
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('9.1 registro → login → /auth/me → refresh con rotación → logout → el refresh token ya no sirve', async () => {
    await register(t, 'ana@correo.com').expect(201);
    const session = await login(t, 'ana@correo.com');

    const me = await t
      .http()
      .get('/auth/me')
      .set('Authorization', bearer(session))
      .expect(200);
    expect(me.body).toMatchObject({
      email: 'ana@correo.com',
      role: 'volunteer',
    });

    const rotated = (await refresh(session.refreshToken).expect(200)).body;
    expect(rotated.refreshToken).not.toBe(session.refreshToken);

    await t
      .http()
      .post('/auth/logout')
      .send({ refreshToken: rotated.refreshToken })
      .expect(204);

    await refresh(rotated.refreshToken).expect(401);
    // The older token of the same session is revoked too, even inside the grace.
    await refresh(session.refreshToken).expect(401);
    // Access token emitido antes del logout: still valid until it expires.
    await t
      .http()
      .get('/auth/me')
      .set('Authorization', `Bearer ${rotated.accessToken}`)
      .expect(200);
  });

  it('9.2 reuso dentro del margen no revoca; fuera del margen revoca todas las sesiones', async () => {
    await register(t, 'ana@correo.com');
    const tab = await login(t, 'ana@correo.com');
    const otherDevice = await login(t, 'ana@correo.com');

    const renewed = (await refresh(tab.refreshToken).expect(200)).body;
    clock.advance(20_000);
    // Another tab still holding the replaced token, inside the 30 seconds.
    await refresh(tab.refreshToken).expect(200);
    await refresh(renewed.refreshToken).expect(200);

    clock.advance(15_000);
    const reused = await refresh(tab.refreshToken).expect(401);
    expect(reused.body.code).toBe('INVALID_REFRESH_TOKEN');
    await refresh(otherDevice.refreshToken).expect(401);
  });

  it('9.3 alta de organización con gestor → primera contraseña → login del gestor con orgId en el token', async () => {
    await seedAdmin(t);
    const admin = await login(t, ADMIN.email, ADMIN.password);

    const organization = await createManager(t, admin, 'gestor@techo.org');
    const manager = await login(t, 'gestor@techo.org');

    expect(manager.user).toEqual({
      id: organization.managers[0].id,
      email: 'gestor@techo.org',
      firstName: 'Gestor',
      lastName: 'Pérez',
      needsName: false,
      role: 'manager',
      organization: { id: organization.id, name: 'Techo Perú' },
    });
    const payload = decodePayload(manager.accessToken);
    expect(payload).toMatchObject({
      sub: manager.user.id,
      role: 'manager',
      orgId: organization.id,
    });
    expect(payload).not.toHaveProperty('email');
  });

  it('9.4 solicitar recuperación → restablecer → login con la nueva contraseña → el refresh token anterior ya no sirve', async () => {
    await register(t, 'ana@correo.com');
    const before = await login(t, 'ana@correo.com');

    await t
      .http()
      .post('/auth/forgot-password')
      .send({ email: 'ana@correo.com' })
      .expect(202);
    const token = t.mailer.lastTo('ana@correo.com')!.token;
    await t
      .http()
      .post('/auth/verify-link')
      .send({ token, type: 'password_reset' })
      .expect(204);
    await t
      .http()
      .post('/auth/reset-password')
      .send({ token, password: 'Nueva-contrasena-1!' })
      .expect(204);

    await login(t, 'ana@correo.com', 'Nueva-contrasena-1!');
    await t
      .http()
      .post('/auth/login')
      .send({ email: 'ana@correo.com', password: PASSWORD })
      .expect(401);
    await refresh(before.refreshToken).expect(401);
  });

  it('9.5 desactivar una organización → su gestor con sesión abierta no puede renovar ni iniciar sesión', async () => {
    await seedAdmin(t);
    const admin = await login(t, ADMIN.email, ADMIN.password);
    const organization = await createManager(t, admin, 'gestor@techo.org');
    const manager = await login(t, 'gestor@techo.org');

    await t
      .http()
      .patch(`/admin/organizations/${organization.id}/status`)
      .set('Authorization', bearer(admin))
      .send({ isActive: false })
      .expect(200);

    await refresh(manager.refreshToken).expect(401);
    const signIn = await t
      .http()
      .post('/auth/login')
      .send({ email: 'gestor@techo.org', password: PASSWORD })
      .expect(401);
    expect(signIn.body.code).toBe('INVALID_CREDENTIALS');

    await t
      .http()
      .patch(`/admin/organizations/${organization.id}/status`)
      .set('Authorization', bearer(admin))
      .send({ isActive: true })
      .expect(200);
    await login(t, 'gestor@techo.org');
  });
});
