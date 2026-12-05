import { DataSource } from 'typeorm';
import type { ExternalOpportunityInput } from '../src/modules/opportunity/application/ports/external-opportunity-catalog.port.js';
import { ExternalOpportunityCatalogModule } from '../src/modules/opportunity/external-opportunity-catalog.module.js';
import { SOURCE_GONE_REASON } from '../src/modules/opportunity/infrastructure/out/persistence/typeorm-external-opportunity-catalog.js';
import { createOpportunityTestApp, daysFromToday, type OpportunityTestApp } from './support/opportunity.js';

const scholarship = (sourceKey: string, overrides: Partial<ExternalOpportunityInput> = {}): ExternalOpportunityInput => ({
  sourceKey,
  type: 'scholarship',
  title: `Beca de maestría ${sourceKey}`,
  institutionName: 'DAAD (Servicio Alemán de Intercambio Académico)',
  officialUrl: `https://www2.daad.de/detail=${sourceKey}`,
  summary: 'Programa para estudiar una maestría en Alemania.',
  requirements: null,
  deadline: null,
  deadlineEstimated: false,
  funding: 'full',
  destinationCountry: 'Alemania',
  studyLevels: ['masters'],
  eligibility: 'Postulantes de Perú',
  remote: false,
  ...overrides,
});

describe('Oportunidades externas de fuentes oficiales (e2e)', () => {
  let t: OpportunityTestApp;
  let db: DataSource;
  const sync = (items: ExternalOpportunityInput[], now = new Date()) =>
    ExternalOpportunityCatalogModule.standalone(db).sync('daad', items, now);
  const search = (query = '') => t.http().get(`/opportunities${query}`).expect(200);

  beforeAll(async () => {
    t = await createOpportunityTestApp();
    db = t.app.get(DataSource);
  });
  beforeEach(async () => {
    await t.reset();
  });
  afterAll(async () => {
    await t.app.close();
  });

  it('publica lo ingerido y lo muestra en la búsqueda pública con su enlace oficial', async () => {
    await expect(sync([scholarship('1'), scholarship('2', { deadline: daysFromToday(30) })])).resolves.toEqual({
      created: 2,
      updated: 0,
      retired: 0,
    });
    const page = await search('?type=scholarship');
    expect(page.body.total).toBe(2);
    expect(page.body.items[0]).toMatchObject({
      origin: 'external',
      type: 'scholarship',
      organization: null,
      institutionName: 'DAAD (Servicio Alemán de Intercambio Académico)',
      funding: 'full',
      destinationCountry: 'Alemania',
      studyLevels: ['masters'],
    });
    expect((await search('?type=volunteering')).body.total).toBe(0);
  });

  it('actualiza sin duplicar y retira lo que la fuente ya no publica', async () => {
    await sync([scholarship('1'), scholarship('2')]);
    await expect(sync([scholarship('1', { title: 'Beca renovada' })])).resolves.toEqual({
      created: 0,
      updated: 1,
      retired: 1,
    });
    const page = await search();
    expect(page.body.items.map((item: { title: string }) => item.title)).toEqual(['Beca renovada']);
    const [gone] = (await db.query("SELECT status, removal_reason FROM opportunities WHERE source_key = '2'")) as {
      status: string;
      removal_reason: string;
    }[];
    expect(gone).toEqual({ status: 'removed', removal_reason: SOURCE_GONE_REASON });
  });

  it('vuelve a publicar una oportunidad que reaparece en la fuente', async () => {
    await sync([scholarship('1'), scholarship('2')]);
    await sync([scholarship('1')]);
    await sync([scholarship('1'), scholarship('2')]);
    expect((await search()).body.total).toBe(2);
  });

  it('oculta las que ya cerraron su plazo', async () => {
    await sync([scholarship('1', { deadline: daysFromToday(-1) })]);
    expect((await search()).body.total).toBe(0);
  });

  it('expone si el cierre es estimado', async () => {
    await sync([scholarship('est', { deadline: daysFromToday(200), deadlineEstimated: true })]);
    const [item] = (await search()).body.items;
    expect(item).toMatchObject({ endDate: daysFromToday(200), deadlineEstimated: true });
  });

  it('calendario: solo las que cierran en el rango, la más próxima primero', async () => {
    await sync([
      scholarship('late', { deadline: daysFromToday(20) }),
      scholarship('soon', { deadline: daysFromToday(5) }),
      scholarship('outside', { deadline: daysFromToday(60) }),
      scholarship('rolling'),
    ]);
    const page = await search(`?deadlineFrom=${daysFromToday(0)}&deadlineTo=${daysFromToday(30)}`);
    expect(page.body.items.map((item: { title: string }) => item.title)).toEqual([
      'Beca de maestría soon',
      'Beca de maestría late',
    ]);
  });

  it('la base exige los datos de una oportunidad externa', async () => {
    await expect(
      db.query(
        `INSERT INTO opportunities (id, origin, status, title, created_at, updated_at)
         VALUES (gen_random_uuid(), 'external', 'published', 'Sin fuente', now(), now())`,
      ),
    ).rejects.toThrow(/opportunities_external_fields_check/);
  });
});
