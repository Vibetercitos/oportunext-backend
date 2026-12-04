import { DataSource } from 'typeorm';
import { login, register, type Session } from './support/identity.js';
import {
  adminAndManager,
  bearer,
  completeOpportunity,
  createOpportunityTestApp,
  type OpportunityTestApp,
} from './support/opportunity.js';

const WANCHAQ = {
  districtCode: '080108',
  address: 'Av. Tullumayo 123',
  lat: -13.521389,
  lng: -71.966667,
};

describe('API de búsqueda de convocatorias (e2e)', () => {
  let t: OpportunityTestApp;
  let manager: Session;
  let volunteer: Session;
  let organizationId: string;

  const as = (session: Session) => ({
    get: (url: string) =>
      t.http().get(url).set('Authorization', bearer(session)),
    post: (url: string) =>
      t.http().post(url).set('Authorization', bearer(session)),
  });

  async function publish(
    overrides: Record<string, unknown> = {},
  ): Promise<string> {
    const draft = await as(manager)
      .post('/opportunities')
      .send({ ...completeOpportunity(), ...overrides })
      .expect(201);
    await as(manager)
      .post(`/opportunities/${draft.body.id}/publish`)
      .expect(200);
    return draft.body.id as string;
  }

  /** Profile row written directly: the search only reads its location. */
  async function setProfileDistrict(session: Session, district: string | null) {
    await t.app.get(DataSource).query(
      `INSERT INTO profiles (id, user_id, first_name, last_name, document_type, document_number, department, province, district, created_at, updated_at)
       VALUES ($1, $2, 'Ana', 'Quispe', 'dni', '12345678', 'Cusco', 'Cusco', $3, now(), now())
       ON CONFLICT (user_id) DO UPDATE SET district = EXCLUDED.district`,
      [crypto.randomUUID(), session.user.id, district],
    );
  }

  beforeAll(async () => {
    t = await createOpportunityTestApp();
  });

  beforeEach(async () => {
    await t.reset();
    ({ manager, organizationId } = await adminAndManager(t));
    await register(t, 'voluntaria@correo.com');
    volunteer = await login(t, 'voluntaria@correo.com');
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('publicar en tres departamentos → filtrar por uno → solo esa aparece', async () => {
    await publish({ title: 'En Cusco', location: WANCHAQ });
    await publish({
      title: 'En Lima',
      location: {
        districtCode: '150122',
        address: 'Av. Larco 100',
        lat: -12.121667,
        lng: -77.029167,
      },
    });
    await publish({
      title: 'En Arequipa',
      location: {
        districtCode: '040101',
        address: 'Calle Mercaderes 200',
        lat: -16.393333,
        lng: -71.528889,
      },
    });

    const all = await as(volunteer).get('/opportunities').expect(200);
    expect(all.body).toMatchObject({
      total: 3,
      page: 1,
      pageSize: 20,
      reference: null,
    });

    const lima = await as(volunteer)
      .get('/opportunities?department=15')
      .expect(200);
    expect(
      lima.body.items.map((item: { title: string }) => item.title),
    ).toEqual(['En Lima']);
    expect(lima.body.items[0]).toMatchObject({
      place: { district: 'Miraflores', province: 'Lima', department: 'Lima' },
      point: { lat: -12.121667, lng: -77.029167 },
      organization: { id: organizationId, name: 'Techo Perú' },
      timeSlots: ['weekends'],
      coverImage: null,
      distanceKm: null,
    });
    expect(lima.body.items[0]).not.toHaveProperty('removal');
    expect(lima.body.items[0]).not.toHaveProperty('createdBy');
  });

  it('cerca de mí: 10 km desde el navegador excluye la de ~15 km; near=profile usa el distrito del perfil', async () => {
    await publish({ title: 'En Wanchaq', location: WANCHAQ });
    await publish({
      title: 'A 15 km',
      location: {
        districtCode: '080101',
        address: 'Afueras',
        lat: -13.386389,
        lng: -71.966667,
      },
    });

    const here = await as(volunteer)
      .get('/opportunities?near=here&lat=-13.521389&lng=-71.966667&radiusKm=10')
      .expect(200);
    expect(
      here.body.items.map((item: { title: string; distanceKm: number }) => [
        item.title,
        item.distanceKm,
      ]),
    ).toEqual([['En Wanchaq', 0]]);
    expect(here.body.reference).toEqual({
      lat: -13.521389,
      lng: -71.966667,
      source: 'browser',
      place: null,
    });

    const missing = await as(volunteer)
      .get('/opportunities?near=profile')
      .expect(400);
    expect(missing.body.code).toBe('PROFILE_LOCATION_MISSING');

    await setProfileDistrict(volunteer, 'Wánchaq');
    const profile = await as(volunteer)
      .get('/opportunities?near=profile&radiusKm=25')
      .expect(200);
    expect(profile.body.reference).toMatchObject({
      source: 'profile',
      place: 'Wanchaq, Cusco',
    });
    expect(
      profile.body.items.map((item: { title: string }) => item.title),
    ).toEqual(['En Wanchaq', 'A 15 km']);
  });

  it('valida los parámetros del contrato', async () => {
    for (const query of [
      'category=deportes',
      'timeSlot=flexible',
      'radiusKm=15&near=here&lat=-12&lng=-77',
      'near=here',
      'department=8',
      'from=12-10-2026',
      'pageSize=500',
    ]) {
      const response = await as(volunteer).get(`/opportunities?${query}`);
      expect([query, response.status, response.body.code]).toEqual([
        query,
        400,
        'VALIDATION_ERROR',
      ]);
    }
    await t
      .http()
      .get('/opportunities')
      .set('Authorization', 'Bearer token-invalido')
      .expect(401);
  });

  it('un visitante sin sesión busca y ve el detalle; near=profile le pide ubicación', async () => {
    const id = await publish({ title: 'Abierta al público', location: WANCHAQ });

    const list = await t.http().get('/opportunities').expect(200);
    expect(list.body.items.map((item: { id: string }) => item.id)).toEqual([id]);
    expect(list.body.reference).toBeNull();

    const detail = await t
      .http()
      .get(`/opportunities/${id}?near=here&lat=-13.519167&lng=-71.976667`)
      .expect(200);
    expect(detail.body).toMatchObject({ id, title: 'Abierta al público', distanceKm: 1.1 });

    const nearProfile = await t.http().get('/opportunities?near=profile').expect(400);
    expect(nearProfile.body.code).toBe('PROFILE_LOCATION_MISSING');
    await t.http().get(`/opportunities/${id}?near=profile`).expect(200);
    await t.http().get('/opportunities/mine').expect(401);
    await t.http().get('/recommendations').expect(401);
  });

  it('el detalle es público solo para convocatorias visibles, y /mine sigue siendo del gestor', async () => {
    const id = await publish({ title: 'Visible', location: WANCHAQ });
    const draft = await as(manager)
      .post('/opportunities')
      .send({ title: 'Borrador' })
      .expect(201);

    const detail = await as(volunteer)
      .get(`/opportunities/${id}?near=here&lat=-13.519167&lng=-71.976667`)
      .expect(200);
    expect(detail.body).toMatchObject({
      id,
      title: 'Visible',
      description: expect.any(String),
      requirements: expect.any(String),
      address: 'Av. Tullumayo 123',
      gallery: [],
      distanceKm: 1.1,
    });

    await as(volunteer).get(`/opportunities/${draft.body.id}`).expect(404);
    await as(volunteer)
      .get(`/opportunities/${crypto.randomUUID()}`)
      .expect(404);
    await as(volunteer).get('/opportunities/no-es-uuid').expect(400);

    const mine = await as(manager).get('/opportunities/mine').expect(200);
    expect(mine.body.total).toBe(2);
    await as(volunteer).get('/opportunities/mine').expect(403);
  });

  it('Perfil con convocatorias publicadas', async () => {
    const id = await publish({ title: 'Del perfil', location: WANCHAQ });
    await as(manager)
      .post('/opportunities')
      .send({ title: 'Borrador oculto' })
      .expect(201);

    const profile = await as(volunteer)
      .get(`/organizaciones/${organizationId}`)
      .expect(200);
    expect(profile.body.publishedOpportunities).toEqual([
      { id, title: 'Del perfil', area: 'education' },
    ]);
  });
});
