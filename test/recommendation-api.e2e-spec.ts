import { DataSource } from 'typeorm';
import { login, register, type Session } from './support/identity.js';
import {
  adminAndManager,
  bearer,
  completeOpportunity,
  createOpportunityTestApp,
  type OpportunityTestApp,
} from './support/opportunity.js';

const MIRAFLORES_LIMA = { districtCode: '150122', address: 'Av. Larco 100', lat: -12.121667, lng: -77.029167 };

describe('API de recomendaciones (e2e)', () => {
  let t: OpportunityTestApp;
  let manager: Session;
  let volunteer: Session;

  const as = (session: Session) => ({
    get: (url: string) => t.http().get(url).set('Authorization', bearer(session)),
    post: (url: string) => t.http().post(url).set('Authorization', bearer(session)),
    put: (url: string) => t.http().put(url).set('Authorization', bearer(session)),
  });

  async function publish(overrides: Record<string, unknown> = {}): Promise<string> {
    const draft = await as(manager).post('/opportunities').send({ ...completeOpportunity(), ...overrides }).expect(201);
    await as(manager).post(`/opportunities/${draft.body.id}/publish`).expect(200);
    return draft.body.id as string;
  }

  /** Complete profile in Wánchaq (Cusco), where completeOpportunity() takes place. */
  async function completeProfile(session: Session, district = 'Wánchaq') {
    await as(session).put('/perfil').send({
      firstName: 'Ana', lastName: 'Quispe', documentType: 'dni', documentNumber: '12345678',
      birthDate: '1999-05-10', department: 'Cusco', province: 'Cusco', district,
      skills: [{ label: 'Matemática', source: 'catalog' }], interests: ['educacion'],
      experience: 'Apoyo escolar', bio: 'Me gusta enseñar', availability: 'weekends',
    }).expect(200);
  }

  beforeAll(async () => {
    t = await createOpportunityTestApp();
  });

  beforeEach(async () => {
    await t.reset();
    ({ manager } = await adminAndManager(t));
    await register(t, 'voluntaria@correo.com');
    volunteer = await login(t, 'voluntaria@correo.com');
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('ordena por puntaje, descarta la presencial lejana, limita a 2 por organización y registra lo servido', async () => {
    await completeProfile(volunteer);
    const nearby = await publish({ title: 'Apoyo escolar en Wanchaq' });
    const remote = await publish({ title: 'Tutoría virtual', modality: 'remote', location: null });
    await publish({ title: 'Apoyo entre semana', timeSlots: ['weekday_mornings'] });
    const far = await publish({ title: 'Apoyo en Lima', location: MIRAFLORES_LIMA });

    const response = await as(volunteer).get('/recommendations').expect(200);

    expect(response.body).toMatchObject({ modelVersion: 'content-v1.1', profileComplete: true, warnings: [] });
    const ids = response.body.items.map((item: { opportunity: { id: string } }) => item.opportunity.id);
    expect(ids).toEqual([nearby, remote]);
    expect(ids).not.toContain(far);
    expect(response.body.items[0]).toMatchObject({
      opportunity: { title: 'Apoyo escolar en Wanchaq', organization: { name: expect.any(String) } },
      reasons: expect.arrayContaining(['Coincide en Matemática.', 'Es de Educación, una causa que te interesa.']),
    });
    expect(response.body.items[0].score).toBeGreaterThan(response.body.items[1].score);

    const logged = await t.app.get(DataSource).query(
      'SELECT opportunity_id, score, model_version, components FROM recommendations WHERE volunteer_id = $1 ORDER BY score DESC',
      [volunteer.user.id],
    ) as Array<{ opportunity_id: string; score: number; model_version: string; components: Record<string, number> }>;
    expect(logged.map((row) => row.opportunity_id)).toEqual([nearby, remote]);
    expect(logged[0]).toMatchObject({ model_version: 'content-v1.1', score: response.body.items[0].score });
    expect(Object.keys(logged[0].components).sort()).toEqual(['cause', 'distance', 'schedule', 'skills']);
  });

  it('registra posición y latencia, y devuelve el id de cada registro', async () => {
    await completeProfile(volunteer);
    await publish({ title: 'Apoyo escolar en Wanchaq' });
    await publish({ title: 'Tutoría virtual', modality: 'remote', location: null });

    const response = await as(volunteer).get('/recommendations').expect(200);

    const rows = await t.app.get(DataSource).query(
      'SELECT id, opportunity_id, position, latency_ms, clicked_at FROM recommendations WHERE volunteer_id = $1 ORDER BY position',
      [volunteer.user.id],
    ) as Array<{ id: string; opportunity_id: string; position: number; latency_ms: number; clicked_at: Date | null }>;
    expect(rows.map((row) => row.position)).toEqual([1, 2]);
    expect(rows[0].latency_ms).toBeGreaterThanOrEqual(0);
    expect(rows[1].latency_ms).toBe(rows[0].latency_ms);
    expect(rows.every((row) => row.clicked_at === null)).toBe(true);
    expect(response.body.items.map((item: { id: string }) => item.id)).toEqual(rows.map((row) => row.id));
  });

  it('con un distrito que el catálogo no reconoce recomienda sin distancia y lo advierte', async () => {
    await completeProfile(volunteer, 'Wanchak');
    await publish({ title: 'Apoyo escolar en Wanchaq' });

    const response = await as(volunteer).get('/recommendations').expect(200);

    expect(response.body.warnings).toEqual([expect.stringContaining('No reconocemos el distrito de tu perfil')]);
    expect(response.body.items).toHaveLength(1);
    expect(response.body.items[0].opportunity.distanceKm).toBeNull();
  });

  it('marca el primer clic solo en una recomendación propia', async () => {
    await completeProfile(volunteer);
    await publish({ title: 'Apoyo escolar en Wanchaq' });
    const [item] = (await as(volunteer).get('/recommendations').expect(200)).body.items as Array<{ id: string }>;
    const clickedAt = async () => ((await t.app.get(DataSource).query(
      'SELECT clicked_at FROM recommendations WHERE id = $1', [item.id],
    )) as Array<{ clicked_at: Date | null }>)[0].clicked_at;

    await as(volunteer).post(`/recommendations/${item.id}/click`).expect(204);
    const first = await clickedAt();
    expect(first).not.toBeNull();
    await as(volunteer).post(`/recommendations/${item.id}/click`).expect(204);
    expect(await clickedAt()).toEqual(first);

    await register(t, 'otra@correo.com');
    const other = await login(t, 'otra@correo.com');
    await as(other).post(`/recommendations/${item.id}/click`).expect(404);
    await as(volunteer).post(`/recommendations/${crypto.randomUUID()}/click`).expect(404);
    await as(volunteer).post('/recommendations/no-es-un-uuid/click').expect(400);
    await as(manager).post(`/recommendations/${item.id}/click`).expect(403);
  });

  it('una convocatoria a la que ya postuló deja de recomendarse', async () => {
    await completeProfile(volunteer);
    const nearby = await publish({ title: 'Apoyo escolar en Wanchaq' });
    const weekday = await publish({ title: 'Apoyo entre semana', timeSlots: ['weekday_mornings'] });
    await as(volunteer).post(`/opportunities/${nearby}/applications`).expect(201);

    const response = await as(volunteer).get('/recommendations').expect(200);

    expect(response.body.items.map((item: { opportunity: { id: string } }) => item.opportunity.id)).toEqual([weekday]);
    expect(response.body.items[0].warnings).toContain('El horario no coincide con tu disponibilidad.');
  });

  it('sin perfil no recomienda y pide completarlo; otro rol recibe 403', async () => {
    await publish();

    const response = await as(volunteer).get('/recommendations').expect(200);

    expect(response.body).toEqual({
      modelVersion: 'content-v1.1',
      profileComplete: false,
      warnings: ['Completa tu perfil para recibir recomendaciones.'],
      items: [],
    });
    await as(manager).get('/recommendations').expect(403);
    await t.http().get('/recommendations').expect(401);
  });
});
