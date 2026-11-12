import { OpportunityRemovalPort } from '../src/modules/opportunity/application/ports/opportunity.port.js';
import { ServiceUnavailableError } from '../src/shared/domain/application-error.js';
import { login, register, type Session } from './support/identity.js';
import {
  adminAndManager,
  bearer,
  completeOpportunity,
  createOpportunityTestApp,
  type OpportunityTestApp,
} from './support/opportunity.js';

/** Status codes of the "Contrato de la API" table, endpoint by endpoint. */
describe('API de convocatorias (e2e)', () => {
  let t: OpportunityTestApp;
  let admin: Session;
  let manager: Session;
  let otherManager: Session;
  let volunteer: Session;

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

  const createDraft = async (body: object = { title: 'Borrador' }) =>
    (await as(manager).post('/opportunities').send(body).expect(201)).body;

  beforeAll(async () => {
    t = await createOpportunityTestApp();
    await t.reset();
    ({ admin, manager } = await adminAndManager(t));
    ({ manager: otherManager } = await adminAndManager(
      t,
      'gestor@otra.pe',
      'Otra Organización',
    ));
    await register(t, 'voluntaria@correo.com');
    volunteer = await login(t, 'voluntaria@correo.com');
  });

  afterAll(async () => {
    await t.app.close();
  });

  describe('POST /opportunities', () => {
    it('201 con la convocatoria en borrador', async () => {
      const draft = await createDraft({ title: 'Limpieza de playa' });
      expect(draft).toMatchObject({
        status: 'draft',
        title: 'Limpieza de playa',
        organization: { name: 'Techo Perú' },
        location: null,
        coverImage: null,
        gallery: [],
      });
    });

    it('400 sin título o con una categoría fuera de la lista', async () => {
      await as(manager).post('/opportunities').send({}).expect(400);
      const response = await as(manager)
        .post('/opportunities')
        .send({ title: 'T', category: 'deportes' })
        .expect(400);
      expect(response.body).toMatchObject({
        code: 'VALIDATION_ERROR',
        fields: [{ field: 'category' }],
      });
    });

    it('Acceso de otro rol: un voluntario no crea convocatorias', async () => {
      const response = await as(volunteer)
        .post('/opportunities')
        .send({ title: 'T' })
        .expect(403);
      expect(response.body.code).toBe('FORBIDDEN');
      await t.http().post('/opportunities').send({ title: 'T' }).expect(401);
    });
  });

  describe('PATCH /opportunities/:id', () => {
    it('200, 400, 403, 404 y 409', async () => {
      const draft = await createDraft();
      const edited = await as(manager)
        .patch(`/opportunities/${draft.id}`)
        .send({ location: { districtCode: '080108', address: 'Plaza' } })
        .expect(200);
      expect(edited.body.location).toMatchObject({
        district: 'Wanchaq',
        province: 'Cusco',
        department: 'Cusco',
      });

      const unknownDistrict = await as(manager)
        .patch(`/opportunities/${draft.id}`)
        .send({ location: { districtCode: '999999' } })
        .expect(400);
      expect(unknownDistrict.body.fields).toEqual([
        { field: 'location.districtCode', message: 'Unknown district' },
      ]);

      const forbidden = await as(otherManager)
        .patch(`/opportunities/${draft.id}`)
        .send({ title: 'Mía' })
        .expect(403);
      expect(forbidden.body.code).toBe('FORBIDDEN');

      const missing = await as(manager)
        .patch(`/opportunities/${crypto.randomUUID()}`)
        .send({ title: 'T' })
        .expect(404);
      expect(missing.body.code).toBe('NOT_FOUND');

      const published = await createDraft(completeOpportunity());
      await as(manager)
        .post(`/opportunities/${published.id}/publish`)
        .expect(200);
      await t.app.get(OpportunityRemovalPort).remove(published.id, {
        reason: 'Contenido engañoso',
        origin: 'admin',
        actorId: crypto.randomUUID(),
      });
      const conflict = await as(manager)
        .patch(`/opportunities/${published.id}`)
        .send({ slots: 3 })
        .expect(409);
      expect(conflict.body.code).toBe('OPPORTUNITY_NOT_EDITABLE');
    });
  });

  describe('POST /opportunities/:id/publish', () => {
    it('400 con los campos que faltan y 200 al completarlos', async () => {
      const draft = await createDraft({ title: 'T', modality: 'remote' });
      const incomplete = await as(manager)
        .post(`/opportunities/${draft.id}/publish`)
        .expect(400);
      expect(
        incomplete.body.fields.map((f: { field: string }) => f.field),
      ).toEqual([
        'description',
        'requirements',
        'category',
        'skills',
        'schedule',
        'timeSlots',
        'startDate',
        'endDate',
        'slots',
      ]);

      await as(manager)
        .patch(`/opportunities/${draft.id}`)
        .send({ ...completeOpportunity(), modality: 'remote' })
        .expect(200);
      const published = await as(manager)
        .post(`/opportunities/${draft.id}/publish`)
        .expect(200);
      expect(published.body).toMatchObject({
        status: 'published',
        location: null,
      });
      expect(published.body.publishedAt).toEqual(expect.any(String));

      await as(otherManager)
        .post(`/opportunities/${draft.id}/publish`)
        .expect(403);
    });
  });

  describe('GET /opportunities/mine', () => {
    it('200 con la página de la organización y 400 con un estado inválido', async () => {
      const response = await as(manager).get('/opportunities/mine').expect(200);
      expect(response.body).toMatchObject({ page: 1, pageSize: 20 });
      expect(response.body.total).toBeGreaterThan(0);
      expect(
        response.body.items.every(
          (item: { organization: { name: string } }) =>
            item.organization.name === 'Techo Perú',
        ),
      ).toBe(true);

      const others = await as(otherManager)
        .get('/opportunities/mine')
        .expect(200);
      expect(others.body.total).toBe(0);

      await as(manager).get('/opportunities/mine?status=hidden').expect(400);
    });

    it('GET /opportunities/mine/:id: 200, 403 y 404', async () => {
      const draft = await createDraft();
      await as(manager).get(`/opportunities/mine/${draft.id}`).expect(200);
      await as(otherManager).get(`/opportunities/mine/${draft.id}`).expect(403);
      await as(manager)
        .get(`/opportunities/mine/${crypto.randomUUID()}`)
        .expect(404);
      await as(manager).get('/opportunities/mine/no-es-uuid').expect(400);
    });
  });

  describe('imágenes', () => {
    it('firma, confirma y quita imágenes', async () => {
      const draft = await createDraft();
      const signature = await as(manager)
        .post(`/opportunities/${draft.id}/images/upload-signature`)
        .send({ kind: 'cover' })
        .expect(200);
      expect(signature.body.uploadUrl).toEqual(expect.any(String));

      t.storage.upload(draft.id, `opp/${draft.id}/cover`);
      const withCover = await as(manager)
        .post(`/opportunities/${draft.id}/images`)
        .send({ kind: 'cover', publicId: `opp/${draft.id}/cover` })
        .expect(200);
      expect(withCover.body.coverImage).toEqual({
        id: expect.any(String),
        url: `https://images.test/opp/${draft.id}/cover`,
      });

      const rejected = await as(manager)
        .post(`/opportunities/${draft.id}/images`)
        .send({ kind: 'gallery', publicId: 'opp/otra/imagen' })
        .expect(400);
      expect(rejected.body.code).toBe('VALIDATION_ERROR');

      await as(manager)
        .delete(`/opportunities/${draft.id}/images/${crypto.randomUUID()}`)
        .expect(404);
      const withoutCover = await as(manager)
        .delete(
          `/opportunities/${draft.id}/images/${withCover.body.coverImage.id}`,
        )
        .expect(200);
      expect(withoutCover.body.coverImage).toBeNull();

      await as(otherManager)
        .post(`/opportunities/${draft.id}/images/upload-signature`)
        .send({ kind: 'cover' })
        .expect(403);
    });

    it('400 con la galería llena', async () => {
      const draft = await createDraft();
      for (let i = 0; i < 6; i++) {
        t.storage.upload(draft.id, `opp/${draft.id}/${i}`);
        await as(manager)
          .post(`/opportunities/${draft.id}/images`)
          .send({ kind: 'gallery', publicId: `opp/${draft.id}/${i}` })
          .expect(200);
      }
      const full = await as(manager)
        .post(`/opportunities/${draft.id}/images/upload-signature`)
        .send({ kind: 'gallery' })
        .expect(400);
      expect(full.body.fields).toEqual([
        { field: 'gallery', message: 'Must have at most 6 images' },
      ]);
    });

    it('503 SERVICE_UNAVAILABLE si el almacenamiento no está configurado', async () => {
      const draft = await createDraft();
      vi.spyOn(t.storage, 'signUpload').mockRejectedValueOnce(
        new ServiceUnavailableError('Image storage'),
      );
      const response = await as(manager)
        .post(`/opportunities/${draft.id}/images/upload-signature`)
        .send({ kind: 'cover' })
        .expect(503);
      expect(response.body.code).toBe('SERVICE_UNAVAILABLE');
    });
  });

  describe('GET /admin/opportunities', () => {
    it('200 para el administrador con todas las organizaciones', async () => {
      await as(otherManager)
        .post('/opportunities')
        .send({ title: 'De otra organización' })
        .expect(201);
      const response = await as(admin).get('/admin/opportunities').expect(200);
      const names = new Set(
        response.body.items.map(
          (item: { organization: { name: string } }) => item.organization.name,
        ),
      );
      expect(names).toEqual(new Set(['Techo Perú', 'Otra Organización']));

      const removed = await as(admin)
        .get('/admin/opportunities?status=removed')
        .expect(200);
      expect(removed.body.items[0].removal).toMatchObject({
        reason: 'Contenido engañoso',
        origin: 'admin',
      });
    });

    it('Acceso de otro rol: 403 para gestores y voluntarios', async () => {
      for (const session of [manager, volunteer]) {
        const response = await as(session)
          .get('/admin/opportunities')
          .expect(403);
        expect(response.body.code).toBe('FORBIDDEN');
      }
    });
  });

  describe('GET /admin/opportunities/:id', () => {
    it('muestra también borradores al administrador y restringe otros roles', async () => {
      const draft = await createDraft({ title: 'Detalle administrativo' });
      const response = await as(admin).get(`/admin/opportunities/${draft.id}`).expect(200);
      expect(response.body).toMatchObject({ id: draft.id, title: 'Detalle administrativo', status: 'draft' });
      await as(manager).get(`/admin/opportunities/${draft.id}`).expect(403);
      await as(volunteer).get(`/admin/opportunities/${draft.id}`).expect(403);
      await as(admin).get(`/admin/opportunities/${crypto.randomUUID()}`).expect(404);
    });
  });

  // Last: it uses up the geocoding rate limit of this app.
  describe('POST /opportunities/geocode', () => {
    it('Dirección encontrada y no encontrada', async () => {
      t.geocoder.result = { lat: -13.52, lng: -71.97 };
      const found = await as(manager)
        .post('/opportunities/geocode')
        .send({ address: 'Av. Tullumayo 123', districtCode: '080108' })
        .expect(200);
      expect(found.body).toEqual({ location: { lat: -13.52, lng: -71.97 } });

      t.geocoder.result = null;
      const notFound = await as(manager)
        .post('/opportunities/geocode')
        .send({ address: 'Calle inexistente', districtCode: '080108' })
        .expect(200);
      expect(notFound.body).toEqual({ location: null });

      await as(manager)
        .post('/opportunities/geocode')
        .send({ address: 'X', districtCode: '999999' })
        .expect(400);
    });

    it('Demasiadas consultas: 429 con Retry-After', async () => {
      let response = await as(manager)
        .post('/opportunities/geocode')
        .send({ address: 'X', districtCode: '080108' });
      while (response.status !== 429) {
        expect(response.status).toBe(200);
        response = await as(manager)
          .post('/opportunities/geocode')
          .send({ address: 'X', districtCode: '080108' });
      }
      expect(response.body.code).toBe('TOO_MANY_REQUESTS');
      expect(response.headers['retry-after']).toEqual(expect.any(String));
    });
  });
});
