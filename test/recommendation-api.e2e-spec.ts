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
  async function completeProfile(session: Session) {
    await as(session).put('/perfil').send({
      firstName: 'Ana', lastName: 'Quispe', documentType: 'dni', documentNumber: '12345678',
      birthDate: '1999-05-10', department: 'Cusco', province: 'Cusco', district: 'Wánchaq',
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

    expect(response.body).toMatchObject({ modelVersion: 'content-v1', profileComplete: true, warnings: [] });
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
    expect(logged[0]).toMatchObject({ model_version: 'content-v1', score: response.body.items[0].score });
    expect(Object.keys(logged[0].components).sort()).toEqual(['cause', 'distance', 'schedule', 'skills']);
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
      modelVersion: 'content-v1',
      profileComplete: false,
      warnings: ['Completa tu perfil para recibir recomendaciones.'],
      items: [],
    });
    await as(manager).get('/recommendations').expect(403);
    await t.http().get('/recommendations').expect(401);
  });
});
