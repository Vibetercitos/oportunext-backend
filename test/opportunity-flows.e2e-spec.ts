import { FixedClock } from '../src/modules/identity/application/testing/in-memory-adapters.js';
import { OpportunityRemovalPort } from '../src/modules/opportunity/application/ports/opportunity.port.js';
import { login, register, type Session } from './support/identity.js';
import {
  adminAndManager,
  bearer,
  completeOpportunity,
  createOpportunityTestApp,
  type OpportunityTestApp,
} from './support/opportunity.js';

const DAY = 24 * 60 * 60 * 1000;

describe('Flujos de convocatorias (e2e)', () => {
  const clock = new FixedClock(new Date());
  let t: OpportunityTestApp;
  let admin: Session;
  let manager: Session;
  let otherManager: Session;

  const as = (session: Session) => ({
    post: (url: string) =>
      t.http().post(url).set('Authorization', bearer(session)),
    patch: (url: string) =>
      t.http().patch(url).set('Authorization', bearer(session)),
    get: (url: string) =>
      t.http().get(url).set('Authorization', bearer(session)),
    delete: (url: string) =>
      t.http().delete(url).set('Authorization', bearer(session)),
  });

  /** Draft with a cover, published as an in-person opportunity in Cusco. */
  async function publishInCusco(): Promise<{ id: string }> {
    const { title, ...rest } = completeOpportunity();
    const draft = await as(manager)
      .post('/opportunities')
      .send({ title })
      .expect(201);
    const id = draft.body.id as string;

    const signature = await as(manager)
      .post(`/opportunities/${id}/images/upload-signature`)
      .send({ kind: 'cover' })
      .expect(200);
    expect(signature.body.uploadUrl).toEqual(expect.any(String));
    // The browser uploads the file to the storage provider with that signature.
    t.storage.upload(id, `opp/${id}/portada`);
    await as(manager)
      .post(`/opportunities/${id}/images`)
      .send({ kind: 'cover', publicId: `opp/${id}/portada` })
      .expect(200);

    await as(manager).patch(`/opportunities/${id}`).send(rest).expect(200);
    await as(manager).post(`/opportunities/${id}/publish`).expect(200);
    return { id };
  }

  beforeAll(async () => {
    t = await createOpportunityTestApp({ clock });
  });

  beforeEach(async () => {
    await t.reset();
    ({ admin, manager } = await adminAndManager(t));
    ({ manager: otherManager } = await adminAndManager(
      t,
      'gestor@otra.pe',
      'Otra Organización',
    ));
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('borrador → imagen principal → publicada en Cusco → aparece en "mis convocatorias"', async () => {
    const { id } = await publishInCusco();

    const mine = await as(manager).get('/opportunities/mine').expect(200);
    expect(mine.body.total).toBe(1);
    expect(mine.body.items[0]).toMatchObject({
      id,
      status: 'published',
      category: 'education',
      modality: 'in_person',
      skills: ['Matemática', 'Paciencia'],
      location: {
        districtCode: '080108',
        district: 'Wanchaq',
        province: 'Cusco',
        department: 'Cusco',
        address: 'Av. Tullumayo 123',
        lat: -13.521389,
        lng: -71.966667,
      },
      coverImage: { url: `https://images.test/opp/${id}/portada` },
      organization: { name: 'Techo Perú' },
      removal: null,
    });
  });

  it('un gestor de otra organización no puede editar, publicar ni cambiar imágenes', async () => {
    const { id } = await publishInCusco();
    const image = (await as(manager).get(`/opportunities/mine/${id}`)).body
      .coverImage.id as string;

    // Built lazily: each supertest request starts the server when created.
    const attempts = [
      () =>
        as(otherManager).patch(`/opportunities/${id}`).send({ title: 'Mía' }),
      () => as(otherManager).post(`/opportunities/${id}/publish`),
      () =>
        as(otherManager)
          .post(`/opportunities/${id}/images/upload-signature`)
          .send({ kind: 'gallery' }),
      () =>
        as(otherManager)
          .post(`/opportunities/${id}/images`)
          .send({ kind: 'gallery', publicId: `opp/${id}/x` }),
      () => as(otherManager).delete(`/opportunities/${id}/images/${image}`),
    ];
    for (const attempt of attempts) {
      const response = await attempt().expect(403);
      expect(response.body.code).toBe('FORBIDDEN');
    }
    const unchanged = await as(manager).get(`/opportunities/mine/${id}`);
    expect(unchanged.body.coverImage.id).toBe(image);
  });

  it('vencida aparece como closed y no se edita; dada de baja muestra el motivo', async () => {
    const expired = await publishInCusco();
    const removed = await publishInCusco();
    await t.app.get(OpportunityRemovalPort).remove(removed.id, {
      reason: 'Denuncia confirmada: pide pagos a los voluntarios',
      origin: 'report',
      actorId: crypto.randomUUID(),
    });

    // Well past the end date (today + 60), whatever the UTC/Lima date gap.
    clock.advance(70 * DAY);
    onTestFinished(() => clock.advance(-70 * DAY));

    const closed = await as(manager)
      .get('/opportunities/mine?status=closed')
      .expect(200);
    expect(closed.body.items.map((item: { id: string }) => item.id)).toEqual([
      expired.id,
    ]);
    const conflict = await as(manager)
      .patch(`/opportunities/${expired.id}`)
      .send({ slots: 3 })
      .expect(409);
    expect(conflict.body.code).toBe('OPPORTUNITY_NOT_EDITABLE');

    const removedView = await as(manager)
      .get(`/opportunities/mine/${removed.id}`)
      .expect(200);
    expect(removedView.body).toMatchObject({
      status: 'removed',
      removal: {
        reason: 'Denuncia confirmada: pide pagos a los voluntarios',
        origin: 'report',
      },
    });
  });

  it('baja directa del administrador: queda dada de baja con origen admin y el gestor ve el motivo', async () => {
    const { id } = await publishInCusco();

    const forbidden = await as(manager)
      .patch(`/admin/opportunities/${id}/removal`)
      .send({ reason: 'intento' })
      .expect(403);
    expect(forbidden.body.code).toBe('FORBIDDEN');

    await as(admin)
      .patch(`/admin/opportunities/${id}/removal`)
      .send({ reason: 'Pide dinero a los voluntarios' })
      .expect(204);

    const view = await as(manager).get(`/opportunities/mine/${id}`).expect(200);
    expect(view.body).toMatchObject({
      status: 'removed',
      removal: { reason: 'Pide dinero a los voluntarios', origin: 'admin' },
    });

    // Ya no está publicada: una segunda baja no aplica.
    const again = await as(admin)
      .patch(`/admin/opportunities/${id}/removal`)
      .send({ reason: 'otra vez' })
      .expect(409);
    expect(again.body.code).toBe('OPPORTUNITY_NOT_EDITABLE');
  });

  it('tres voluntarios denuncian y la convocatoria sigue publicada', async () => {
    const { id } = await publishInCusco();
    const reportIds: string[] = [];
    for (const number of [1, 2, 3]) {
      const email = `denunciante${number}@correo.pe`;
      await register(t, email).expect(201);
      const volunteer = await login(t, email);
      const created = await as(volunteer).post(`/opportunities/${id}/reports`)
        .send({ reason: 'misleading' }).expect(201);
      reportIds.push(created.body.id as string);
      await as(volunteer).post(`/opportunities/${id}/reports`)
        .send({ reason: 'misleading' }).expect(409);
    }
    expect(new Set(reportIds).size).toBe(3);
    const pending = await as(admin).get('/admin/reports').expect(200);
    expect(pending.body).toMatchObject([{ opportunityId: id, count: 3, status: 'published', organizationName: 'Techo Perú', department: 'Cusco', district: 'Wanchaq' }]);
    expect(JSON.stringify(pending.body)).not.toContain('denunciante1@correo.pe');
    const search = await as(admin).get('/opportunities').expect(200);
    expect(search.body.items.map((item: { id: string }) => item.id)).toContain(id);
  });

  it('confirmar una denuncia da de baja la convocatoria y vacía las pendientes', async () => {
    const { id } = await publishInCusco();
    await register(t, 'denunciante@correo.pe').expect(201);
    const volunteer = await login(t, 'denunciante@correo.pe');
    const report = await as(volunteer).post(`/opportunities/${id}/reports`)
      .send({ reason: 'charges_money' }).expect(201);
    const denied = await as(manager).patch(`/admin/reports/${report.body.id}/resolve`)
      .send({ decision: 'uphold', reason: 'Solicita pagos' }).expect(403);
    expect(denied.body.code).toBe('FORBIDDEN');
    await as(admin).patch(`/admin/reports/${report.body.id}/resolve`)
      .send({ decision: 'uphold', reason: 'Solicita pagos' }).expect(200);
    expect((await as(admin).get('/admin/reports').expect(200)).body).toEqual([]);
    const managerView = await as(manager).get(`/opportunities/mine/${id}`).expect(200);
    expect(managerView.body).toMatchObject({ status: 'removed', removal: { origin: 'report', reason: 'Solicita pagos' } });
    const search = await as(admin).get('/opportunities').expect(200);
    expect(search.body.items.map((item: { id: string }) => item.id)).not.toContain(id);
  });
});
