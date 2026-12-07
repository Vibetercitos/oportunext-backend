import {
  ADMIN,
  bearer,
  CONSENT_VERSION,
  createIdentityTestApp,
  createManager,
  type IdentityTestApp,
  login,
  PASSWORD,
  register,
  seedAdmin,
  type Session,
} from './support/identity.js';

/** One block per row of the "Contrato de la API" table in design.md. */
describe('Contrato de la API de identity (e2e)', () => {
  let t: IdentityTestApp;

  beforeAll(async () => {
    t = await createIdentityTestApp();
  });

  beforeEach(async () => {
    await t.reset();
  });

  afterAll(async () => {
    await t.app.close();
  });

  describe('POST /auth/register', () => {
    it('201 sin cuerpo ni tokens', async () => {
      const response = await register(t, 'ana@correo.com').expect(201);
      expect(response.body).toEqual({});
    });

    it('400 VALIDATION_ERROR con el campo rechazado', async () => {
      const response = await t
        .http()
        .post('/auth/register')
        .send({
          firstName: 'Ana',
          lastName: 'Torres',
          email: 'ana@correo.com',
          password: 'corta',
          consentAccepted: true,
          consentVersion: CONSENT_VERSION,
        })
        .expect(400);
      expect(response.body).toMatchObject({
        code: 'VALIDATION_ERROR',
        fields: [{ field: 'password' }],
      });

      const missing = await t
        .http()
        .post('/auth/register')
        .send({})
        .expect(400);
      expect(
        missing.body.fields.map((f: { field: string }) => f.field),
      ).toEqual(
        expect.arrayContaining([
          'firstName',
          'lastName',
          'email',
          'password',
          'consentAccepted',
          'consentVersion',
        ]),
      );
    });

    it('400 VALIDATION_ERROR con nombres de menos de 2 caracteres, sin crear la cuenta', async () => {
      const response = await t
        .http()
        .post('/auth/register')
        .send({
          firstName: ' A ',
          lastName: '',
          email: 'ana@correo.com',
          password: PASSWORD,
          consentAccepted: true,
          consentVersion: CONSENT_VERSION,
        })
        .expect(400);
      expect(response.body).toMatchObject({
        code: 'VALIDATION_ERROR',
        fields: [{ field: 'firstName' }, { field: 'lastName' }],
      });
      await register(t, 'ana@correo.com').expect(201);
    });

    it('400 CONSENT_VERSION_MISMATCH', async () => {
      const response = await t
        .http()
        .post('/auth/register')
        .send({
          firstName: 'Ana',
          lastName: 'Torres',
          email: 'ana@correo.com',
          password: PASSWORD,
          consentAccepted: true,
          consentVersion: '2025-01',
        })
        .expect(400);
      expect(response.body.code).toBe('CONSENT_VERSION_MISMATCH');
    });

    it('409 EMAIL_ALREADY_REGISTERED, también con otra escritura del correo', async () => {
      await register(t, 'ana@correo.com').expect(201);
      const response = await register(t, ' ANA@Correo.com').expect(409);
      expect(response.body).toEqual({
        statusCode: 409,
        code: 'EMAIL_ALREADY_REGISTERED',
        message: 'Email already registered',
      });
    });
  });

  describe('POST /auth/login', () => {
    it('200 con accessToken, refreshToken y user', async () => {
      await register(t, 'ana@correo.com');
      const session = await login(t, 'ana@correo.com');

      expect(session).toEqual({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
        user: {
          id: expect.any(String),
          email: 'ana@correo.com',
          firstName: 'Ana',
          lastName: 'Torres',
          needsName: false,
          role: 'volunteer',
          organization: null,
        },
      });
    });

    it('401 INVALID_CREDENTIALS', async () => {
      await register(t, 'ana@correo.com');
      const response = await t
        .http()
        .post('/auth/login')
        .send({ email: 'ana@correo.com', password: 'otra-contrasena' })
        .expect(401);
      expect(response.body.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('POST /auth/refresh', () => {
    it('200 con un nuevo par de tokens', async () => {
      await register(t, 'ana@correo.com');
      const session = await login(t, 'ana@correo.com');

      const response = await t
        .http()
        .post('/auth/refresh')
        .send({ refreshToken: session.refreshToken })
        .expect(200);

      expect(response.body).toEqual({
        accessToken: expect.any(String),
        refreshToken: expect.any(String),
      });
      expect(response.body.refreshToken).not.toBe(session.refreshToken);
    });

    it('401 INVALID_REFRESH_TOKEN', async () => {
      const response = await t
        .http()
        .post('/auth/refresh')
        .send({ refreshToken: 'desconocido' })
        .expect(401);
      expect(response.body.code).toBe('INVALID_REFRESH_TOKEN');
    });
  });

  describe('POST /auth/logout', () => {
    it('204 siempre, sin access token', async () => {
      await register(t, 'ana@correo.com');
      const session = await login(t, 'ana@correo.com');

      await t
        .http()
        .post('/auth/logout')
        .send({ refreshToken: session.refreshToken })
        .expect(204);
      await t
        .http()
        .post('/auth/logout')
        .send({ refreshToken: 'desconocido' })
        .expect(204);
    });
  });

  describe('Sesión con refresh cookie', () => {
    const origin = 'http://localhost:5173';
    const cookieMode = 'cookie';
    const cookieOf = (response: { headers: Record<string, unknown> }): string => {
      const header = response.headers['set-cookie'];
      if (!Array.isArray(header) || typeof header[0] !== 'string') {
        throw new Error('Expected Set-Cookie');
      }
      return header[0].split(';')[0];
    };

    it('entrega el refresh token solo en HttpOnly cookie y lo rota', async () => {
      await register(t, 'cookie@correo.com');
      const loginResponse = await t.http().post('/auth/login')
        .set('Origin', origin).set('X-Session-Mode', cookieMode)
        .send({ email: 'cookie@correo.com', password: PASSWORD }).expect(200);
      expect(loginResponse.body.accessToken).toEqual(expect.any(String));
      expect(loginResponse.body.refreshToken).toBeUndefined();
      expect(loginResponse.headers['set-cookie'][0]).toContain('HttpOnly');
      expect(loginResponse.headers['set-cookie'][0]).toContain('SameSite=Lax');
      const firstCookie = cookieOf(loginResponse);

      const renewed = await t.http().post('/auth/refresh')
        .set('Origin', origin).set('X-Session-Mode', cookieMode)
        .set('Cookie', firstCookie).send({}).expect(200);
      expect(renewed.body).toEqual({ accessToken: expect.any(String) });
      const secondCookie = cookieOf(renewed);
      expect(secondCookie).not.toBe(firstCookie);

      const loggedOut = await t.http().post('/auth/logout')
        .set('Origin', origin).set('X-Session-Mode', cookieMode)
        .set('Cookie', secondCookie).send({}).expect(204);
      expect(loggedOut.headers['set-cookie'][0]).toContain('Expires=');
      await t.http().post('/auth/refresh')
        .set('Origin', origin).set('X-Session-Mode', cookieMode)
        .set('Cookie', secondCookie).send({}).expect(401);
    });

    it('renueva y cierra la sesión sin cuerpo, como el navegador al recargar', async () => {
      await register(t, 'recarga@correo.com');
      const loginResponse = await t.http().post('/auth/login')
        .set('Origin', origin).set('X-Session-Mode', cookieMode)
        .send({ email: 'recarga@correo.com', password: PASSWORD }).expect(200);

      // The frontend posts /auth/refresh and /auth/logout with no body and no
      // Content-Type: the token travels only in the cookie.
      const renewed = await t.http().post('/auth/refresh')
        .set('Origin', origin).set('X-Session-Mode', cookieMode)
        .set('Cookie', cookieOf(loginResponse)).expect(200);
      expect(renewed.body).toEqual({ accessToken: expect.any(String) });

      const cookie = cookieOf(renewed);
      const loggedOut = await t.http().post('/auth/logout')
        .set('Origin', origin).set('X-Session-Mode', cookieMode)
        .set('Cookie', cookie).expect(204);
      expect(loggedOut.headers['set-cookie'][0]).toContain('Expires=');
      await t.http().post('/auth/refresh')
        .set('Origin', origin).set('X-Session-Mode', cookieMode)
        .set('Cookie', cookie).expect(401);
    });

    it('sin cookie ni cuerpo responde 401, no un error de validación', async () => {
      await t.http().post('/auth/refresh')
        .set('Origin', origin).set('X-Session-Mode', cookieMode).expect(401);
      await t.http().post('/auth/logout')
        .set('Origin', origin).set('X-Session-Mode', cookieMode).expect(204);
      await t.http().post('/auth/refresh').expect(401);
    });

    it('rechaza un origen ausente o ajeno antes de usar la cookie', async () => {
      await register(t, 'csrf@correo.com');
      const loginResponse = await t.http().post('/auth/login')
        .set('Origin', origin).set('X-Session-Mode', cookieMode)
        .send({ email: 'csrf@correo.com', password: PASSWORD }).expect(200);
      const cookie = cookieOf(loginResponse);
      await t.http().post('/auth/refresh')
        .set('X-Session-Mode', cookieMode).set('Cookie', cookie).send({}).expect(403);
      await t.http().post('/auth/logout')
        .set('Origin', 'https://evil.example').set('X-Session-Mode', cookieMode)
        .set('Cookie', cookie).send({}).expect(403);
      await t.http().post('/auth/refresh')
        .set('Origin', origin).set('X-Session-Mode', cookieMode)
        .set('Cookie', cookie).send({}).expect(200);
    });

    it('migra un refresh token antiguo a cookie sin devolverlo en JSON', async () => {
      await register(t, 'migration@correo.com');
      const legacy = await login(t, 'migration@correo.com');
      const migrated = await t.http().post('/auth/refresh')
        .set('Origin', origin).set('X-Session-Mode', cookieMode)
        .send({ refreshToken: legacy.refreshToken }).expect(200);
      expect(migrated.body).toEqual({ accessToken: expect.any(String) });
      expect(cookieOf(migrated)).toContain('oxt-refresh=');
    });
  });

  describe('GET /auth/me', () => {
    it('200 con el SessionUser', async () => {
      await register(t, 'ana@correo.com');
      const session = await login(t, 'ana@correo.com');

      const response = await t
        .http()
        .get('/auth/me')
        .set('Authorization', bearer(session))
        .expect(200);

      expect(response.body).toEqual(session.user);
      expect(response.body).toMatchObject({ firstName: 'Ana', lastName: 'Torres', needsName: false });
    });

    it('PATCH 200: completa el nombre de una cuenta que no lo tenía', async () => {
      await seedAdmin(t);
      const admin = await login(t, ADMIN.email, ADMIN.password);
      expect(admin.user).toMatchObject({ firstName: null, lastName: null, needsName: true });

      const renamed = await t
        .http()
        .patch('/auth/me')
        .set('Authorization', bearer(admin))
        .send({ firstName: '  Rosa  María ', lastName: 'Quispe' })
        .expect(200);
      expect(renamed.body).toMatchObject({ firstName: 'Rosa María', lastName: 'Quispe', needsName: false });
      const me = await t.http().get('/auth/me').set('Authorization', bearer(admin)).expect(200);
      expect(me.body).toMatchObject({ firstName: 'Rosa María', lastName: 'Quispe' });
    });

    it('PATCH 400: nombre inválido sin cambiar la cuenta', async () => {
      await register(t, 'ana@correo.com');
      const session = await login(t, 'ana@correo.com');
      const response = await t
        .http()
        .patch('/auth/me')
        .set('Authorization', bearer(session))
        .send({ firstName: 'A', lastName: 'Torres' })
        .expect(400);
      expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR', fields: [{ field: 'firstName' }] });
      const me = await t.http().get('/auth/me').set('Authorization', bearer(session)).expect(200);
      expect(me.body.firstName).toBe('Ana');
    });

    it('PATCH 401 sin token', async () => {
      await t.http().patch('/auth/me').send({ firstName: 'Ana', lastName: 'Torres' }).expect(401);
    });

    it('401 UNAUTHENTICATED sin token', async () => {
      const response = await t.http().get('/auth/me').expect(401);
      expect(response.body.code).toBe('UNAUTHENTICATED');
    });
  });

  describe('Enlaces: verify-link, set-password, forgot-password y reset-password', () => {
    let admin: Session;

    beforeEach(async () => {
      await seedAdmin(t);
      admin = await login(t, ADMIN.email, ADMIN.password);
    });

    async function setPasswordToken() {
      await t
        .http()
        .post('/admin/organizations')
        .set('Authorization', bearer(admin))
        .send({ name: 'Techo Perú', managerEmail: 'gestor@techo.org', managerFirstName: 'Gestor', managerLastName: 'Pérez' })
        .expect(201);
      return t.mailer.lastTo('gestor@techo.org')!.token;
    }

    it('POST /auth/verify-link: 204 y 400 INVALID_OR_EXPIRED_LINK', async () => {
      const token = await setPasswordToken();

      await t
        .http()
        .post('/auth/verify-link')
        .send({ token, type: 'set_password' })
        .expect(204);
      const wrongType = await t
        .http()
        .post('/auth/verify-link')
        .send({ token, type: 'password_reset' })
        .expect(400);
      expect(wrongType.body.code).toBe('INVALID_OR_EXPIRED_LINK');
      const invalidType = await t
        .http()
        .post('/auth/verify-link')
        .send({ token, type: 'otro' })
        .expect(400);
      expect(invalidType.body.code).toBe('VALIDATION_ERROR');
    });

    it('POST /auth/set-password: 204, luego 400 INVALID_OR_EXPIRED_LINK', async () => {
      const token = await setPasswordToken();

      const weak = await t
        .http()
        .post('/auth/set-password')
        .send({ token, password: 'corta' })
        .expect(400);
      expect(weak.body.code).toBe('VALIDATION_ERROR');

      await t
        .http()
        .post('/auth/set-password')
        .send({ token, password: PASSWORD })
        .expect(204);
      const reused = await t
        .http()
        .post('/auth/set-password')
        .send({ token, password: PASSWORD })
        .expect(400);
      expect(reused.body.code).toBe('INVALID_OR_EXPIRED_LINK');
    });

    it('POST /auth/forgot-password: 202 con el mismo cuerpo exista o no la cuenta', async () => {
      await register(t, 'ana@correo.com');

      const existing = await t
        .http()
        .post('/auth/forgot-password')
        .send({ email: 'ana@correo.com' })
        .expect(202);
      const unknown = await t
        .http()
        .post('/auth/forgot-password')
        .send({ email: 'nadie@correo.com' })
        .expect(202);

      expect(existing.body).toEqual(unknown.body);
      expect(t.mailer.sent.map((mail) => mail.to)).toEqual(['ana@correo.com']);
    });

    it('POST /auth/reset-password: 204 y 400 INVALID_OR_EXPIRED_LINK', async () => {
      await register(t, 'ana@correo.com');
      await t
        .http()
        .post('/auth/forgot-password')
        .send({ email: 'ana@correo.com' });
      const token = t.mailer.lastTo('ana@correo.com')!.token;

      await t
        .http()
        .post('/auth/reset-password')
        .send({ token, password: 'Nueva-contrasena-1!' })
        .expect(204);
      const reused = await t
        .http()
        .post('/auth/reset-password')
        .send({ token, password: 'Nueva-contrasena-2!' })
        .expect(400);
      expect(reused.body.code).toBe('INVALID_OR_EXPIRED_LINK');
    });
  });

  describe('Endpoints del administrador', () => {
    let admin: Session;
    let volunteer: Session;

    beforeEach(async () => {
      await seedAdmin(t);
      admin = await login(t, ADMIN.email, ADMIN.password);
      await register(t, 'ana@correo.com');
      volunteer = await login(t, 'ana@correo.com');
    });

    it('GET /admin/users: 200 paginado y filtrable por rol', async () => {
      await createManager(t, admin, 'gestor@techo.org');
      for (const n of [1, 2]) await register(t, `v${n}@correo.com`);

      const page = await t
        .http()
        .get('/admin/users?page=2&pageSize=2&role=volunteer')
        .set('Authorization', bearer(admin))
        .expect(200);

      expect(page.body).toMatchObject({ total: 3, page: 2, pageSize: 2 });
      expect(page.body.items).toHaveLength(1);
      expect(page.body.items[0]).toEqual({
        id: expect.any(String),
        email: expect.any(String),
        role: 'volunteer',
        isActive: true,
        organization: null,
        displayName: 'Ana Torres',
        department: null,
        district: null,
        createdAt: expect.any(String),
      });

      const all = await t
        .http()
        .get('/admin/users')
        .set('Authorization', bearer(admin))
        .expect(200);
      expect(all.body).toMatchObject({ total: 4, page: 1, pageSize: 20 });
    });

    it('GET /admin/users: 400 con un pageSize fuera de rango', async () => {
      const response = await t
        .http()
        .get('/admin/users?pageSize=101')
        .set('Authorization', bearer(admin))
        .expect(400);
      expect(response.body.fields).toEqual([
        expect.objectContaining({ field: 'pageSize' }),
      ]);
    });

    it('PATCH /admin/users/:id/status: 200, 404 NOT_FOUND y 400 con un id inválido', async () => {
      const changed = await t
        .http()
        .patch(`/admin/users/${volunteer.user.id}/status`)
        .set('Authorization', bearer(admin))
        .send({ isActive: false })
        .expect(200);
      expect(changed.body).toEqual({ id: volunteer.user.id, isActive: false });

      const missing = await t
        .http()
        .patch(`/admin/users/${crypto.randomUUID()}/status`)
        .set('Authorization', bearer(admin))
        .send({ isActive: false })
        .expect(404);
      expect(missing.body.code).toBe('NOT_FOUND');

      const adminAccount = await t
        .http()
        .patch(`/admin/users/${admin.user.id}/status`)
        .set('Authorization', bearer(admin))
        .send({ isActive: false })
        .expect(404);
      expect(adminAccount.body.code).toBe('NOT_FOUND');

      await t
        .http()
        .patch('/admin/users/no-es-uuid/status')
        .set('Authorization', bearer(admin))
        .send({ isActive: false })
        .expect(400);
    });

    it('POST /admin/organizations: 201 y 409 EMAIL_ALREADY_REGISTERED', async () => {
      const created = await t
        .http()
        .post('/admin/organizations')
        .set('Authorization', bearer(admin))
        .send({ name: 'Techo Perú', managerEmail: 'gestor@techo.org', managerFirstName: 'Gestor', managerLastName: 'Pérez' })
        .expect(201);
      expect(created.body).toEqual({
        id: expect.any(String),
        name: 'Techo Perú',
        isActive: true,
        managers: [{ id: expect.any(String), email: 'gestor@techo.org', displayName: 'Gestor Pérez' }],
      });

      const duplicated = await t
        .http()
        .post('/admin/organizations')
        .set('Authorization', bearer(admin))
        .send({ name: 'Otra', managerEmail: 'ana@correo.com', managerFirstName: 'Gestor', managerLastName: 'Pérez' })
        .expect(409);
      expect(duplicated.body.code).toBe('EMAIL_ALREADY_REGISTERED');
    });

    it('GET /admin/organizations: 200 paginado con sus gestores', async () => {
      await createManager(t, admin, 'gestor@techo.org');

      const response = await t
        .http()
        .get('/admin/organizations')
        .set('Authorization', bearer(admin))
        .expect(200);

      expect(response.body).toMatchObject({ total: 1, page: 1, pageSize: 20 });
      expect(response.body.items[0]).toMatchObject({
        name: 'Techo Perú',
        isActive: true,
        managers: [{ email: 'gestor@techo.org' }],
      });
    });

    it('PATCH /admin/organizations/:id/status: 200 y 404 NOT_FOUND', async () => {
      const organization = await createManager(t, admin, 'gestor@techo.org');

      const changed = await t
        .http()
        .patch(`/admin/organizations/${organization.id}/status`)
        .set('Authorization', bearer(admin))
        .send({ isActive: false })
        .expect(200);
      expect(changed.body).toEqual({ id: organization.id, isActive: false });

      const missing = await t
        .http()
        .patch(`/admin/organizations/${crypto.randomUUID()}/status`)
        .set('Authorization', bearer(admin))
        .send({ isActive: true })
        .expect(404);
      expect(missing.body.code).toBe('NOT_FOUND');
    });

    it('Acceso de otro rol: voluntarios y gestores reciben 403 FORBIDDEN', async () => {
      await createManager(t, admin, 'gestor@techo.org');
      const manager = await login(t, 'gestor@techo.org');
      const anyId = crypto.randomUUID();

      for (const session of [volunteer, manager]) {
        const calls = [
          () => t.http().get('/admin/users'),
          () =>
            t
              .http()
              .patch(`/admin/users/${anyId}/status`)
              .send({ isActive: false }),
          () => t.http().get('/admin/organizations'),
          () =>
            t
              .http()
              .post('/admin/organizations')
              .send({ name: 'X', managerEmail: 'x@correo.com' }),
          () =>
            t
              .http()
              .patch(`/admin/organizations/${anyId}/status`)
              .send({ isActive: false }),
        ];
        for (const call of calls) {
          const response = await call()
            .set('Authorization', bearer(session))
            .expect(403);
          expect(response.body.code).toBe('FORBIDDEN');
        }
      }
    });
  });
});
