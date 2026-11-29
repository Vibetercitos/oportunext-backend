import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { ADMIN, createIdentityTestApp, createManager, type IdentityTestApp, login, register, seedAdmin } from './support/identity.js';

describe('Integridad de las postulaciones guardadas (e2e)', () => {
  let t: IdentityTestApp;
  let db: DataSource;
  let opportunityId: string;
  let volunteerId: string;

  beforeAll(async () => {
    t = await createIdentityTestApp();
    db = t.app.get(DataSource);
  });
  beforeEach(async () => {
    await t.reset();
    await seedAdmin(t);
    const admin = await login(t, ADMIN.email, ADMIN.password);
    const organization = await createManager(t, admin, 'gestor@techo.org');
    await register(t, 'ana@correo.com').expect(201);
    volunteerId = (await login(t, 'ana@correo.com')).user.id;
    opportunityId = randomUUID();
    await db.query(
      "INSERT INTO opportunities (id, organization_id, created_by, status, title, created_at, updated_at) VALUES ($1, $2, $3, 'published', 'Taller de lectura', now(), now())",
      [opportunityId, organization.id, organization.managers[0].id],
    );
  });
  afterAll(async () => { await t.app.close(); });

  const insert = (status: string, opportunity = opportunityId, volunteer = volunteerId) =>
    db.query('INSERT INTO applications (id, opportunity_id, volunteer_id, status) VALUES ($1, $2, $3, $4)', [randomUUID(), opportunity, volunteer, status]);

  it('guarda una postulación válida', async () => {
    await insert('submitted');
    const [row] = (await db.query('SELECT status FROM applications')) as { status: string }[];
    expect(row.status).toBe('submitted');
  });

  it('rechaza un estado desconocido', async () => {
    await expect(insert('aceptada')).rejects.toThrow(/application_status/);
  });

  it('rechaza una convocatoria inexistente', async () => {
    await expect(insert('submitted', randomUUID())).rejects.toThrow(/FK_applications_opportunity/);
  });

  it('rechaza un voluntario inexistente', async () => {
    await expect(insert('submitted', opportunityId, randomUUID())).rejects.toThrow(/FK_applications_volunteer/);
  });

  it('impide borrar una convocatoria o un usuario con postulaciones', async () => {
    await insert('accepted');
    await expect(db.query('DELETE FROM opportunities WHERE id = $1', [opportunityId])).rejects.toThrow(/FK_applications_opportunity/);
    await expect(db.query('DELETE FROM users WHERE id = $1', [volunteerId])).rejects.toThrow(/FK_applications_volunteer/);
  });
});
