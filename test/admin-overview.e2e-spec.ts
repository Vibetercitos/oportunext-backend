import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { ADMIN, bearer, createIdentityTestApp, createManager, type IdentityTestApp, login, register, seedAdmin } from './support/identity.js';

describe('Resúmenes del panel de administración (e2e)', () => {
  let t: IdentityTestApp;

  beforeAll(async () => { t = await createIdentityTestApp(); });
  beforeEach(async () => { await t.reset(); });
  afterAll(async () => { await t.app.close(); });

  it('muestra datos reales solo a administradores', async () => {
    await seedAdmin(t);
    const admin = await login(t, ADMIN.email, ADMIN.password);
    const organization = await createManager(t, admin, 'gestor@techo.org');
    await register(t, 'ana@correo.com').expect(201);
    const volunteer = await login(t, 'ana@correo.com');
    const db = t.app.get(DataSource);
    const publishedId = randomUUID();
    const removedId = randomUUID();
    await db.query("UPDATE organizations SET department = 'Cusco', district = 'Santiago' WHERE id = $1", [organization.id]);
    await db.query("INSERT INTO profiles (id, user_id, first_name, last_name, document_type, document_number, department, district, cv_key) VALUES ($1, $2, 'Ana', 'Torres', 'dni', '12345678', 'Cusco', 'Santiago', 'private/cv.pdf')", [randomUUID(), volunteer.user.id]);
    await db.query("INSERT INTO opportunities (id, organization_id, created_by, status, title, created_at, updated_at) VALUES ($1, $3, $4, 'published', 'Taller de lectura', now(), now()), ($2, $3, $4, 'removed', 'Colecta escolar', now(), now())", [publishedId, removedId, organization.id, organization.managers[0].id]);
    await db.query("INSERT INTO applications (id, opportunity_id, volunteer_id, status) VALUES ($1, $2, $3, 'accepted')", [randomUUID(), publishedId, volunteer.user.id]);
    await db.query("INSERT INTO denuncias (id, convocatoria_id, voluntario_id, reason, status, created_at) VALUES ($1, $2, $3, 'misleading', 'pending', now())", [randomUUID(), publishedId, volunteer.user.id]);

    const organizations = await t.http().get('/admin/organizations?page=1&pageSize=10').set('Authorization', bearer(admin)).expect(200);
    expect(organizations.body.items).toEqual(expect.arrayContaining([expect.objectContaining({ id: organization.id, department: 'Cusco', district: 'Santiago', opportunityCount: 2 })]));
    const users = await t.http().get('/admin/users?page=1&pageSize=10').set('Authorization', bearer(admin)).expect(200);
    expect(users.body.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: volunteer.user.id, displayName: 'Ana Torres', department: 'Cusco', district: 'Santiago' }),
      // Managers have names now: they come from the account, not from a profile.
      expect.objectContaining({ id: organization.managers[0].id, displayName: 'Gestor Pérez' }),
    ]));

    const organizationOverview = await t.http()
      .get(`/admin/organizations/${organization.id}/overview`)
      .set('Authorization', bearer(admin)).expect(200);
    expect(organizationOverview.body).toMatchObject({ id: organization.id, department: 'Cusco', district: 'Santiago', opportunityCount: 2, applicationCount: 1, removedCount: 1 });
    expect(organizationOverview.body.opportunities).toEqual(expect.arrayContaining([expect.objectContaining({ title: 'Taller de lectura', status: 'published' }), expect.objectContaining({ title: 'Colecta escolar', status: 'removed' })]));

    const userOverview = await t.http()
      .get(`/admin/users/${volunteer.user.id}/overview`)
      .set('Authorization', bearer(admin)).expect(200);
    expect(userOverview.body).toMatchObject({ id: volunteer.user.id, displayName: 'Ana Torres', department: 'Cusco', district: 'Santiago', hasCv: true, hasProfile: true, applicationCount: 1, acceptedCount: 1, reportCount: 1, lastApplication: { title: 'Taller de lectura' } });
    expect(userOverview.body).not.toHaveProperty('cvKey');

    await t.http().get(`/admin/organizations/${organization.id}/overview`).set('Authorization', bearer(volunteer)).expect(403);
    await t.http().get(`/admin/users/${volunteer.user.id}/overview`).set('Authorization', bearer(volunteer)).expect(403);
    await t.http().get('/admin/organizations/00000000-0000-4000-8000-000000000001/overview').set('Authorization', bearer(admin)).expect(404);
  });
});
