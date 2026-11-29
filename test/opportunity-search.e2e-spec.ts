import type { DataSource } from 'typeorm';
import { PersonName } from '../src/modules/identity/domain/person-name.js';
import { Email } from '../src/modules/identity/domain/email.js';
import { Organization } from '../src/modules/identity/domain/organization.js';
import { User } from '../src/modules/identity/domain/user.js';
import { TypeOrmOrganizationRepository } from '../src/modules/identity/infrastructure/out/persistence/typeorm-organization.repository.js';
import { TypeOrmUserRepository } from '../src/modules/identity/infrastructure/out/persistence/typeorm-user.repository.js';
import type { SearchCriteria } from '../src/modules/opportunity/application/ports/opportunity-search.port.js';
import {
  limaDate,
  Opportunity,
  type OpportunityInput,
} from '../src/modules/opportunity/domain/opportunity.js';
import { ProfileVolunteerLocation } from '../src/modules/opportunity/infrastructure/out/persistence/profile-volunteer-location.js';
import { TypeOrmOpportunityRepository } from '../src/modules/opportunity/infrastructure/out/persistence/typeorm-opportunity.repository.js';
import { TypeOrmOpportunitySearch } from '../src/modules/opportunity/infrastructure/out/persistence/typeorm-opportunity.search.js';
import {
  createTestDataSource,
  truncateIdentityTables,
} from './support/database.js';
import { daysFromToday } from './support/opportunity.js';

const WANCHAQ = { lat: -13.521389, lng: -71.966667 };

const base = (overrides: OpportunityInput = {}): OpportunityInput => ({
  title: 'Apoyo escolar',
  description: 'Reforzamiento de matemática.',
  requirements: 'Mayor de 18 años.',
  category: 'education',
  skills: ['Paciencia'],
  modality: 'in_person',
  schedule: 'Sábados de 9:00 a 12:00',
  timeSlots: ['weekends'],
  startDate: daysFromToday(10),
  endDate: daysFromToday(60),
  slots: 10,
  location: {
    districtCode: '080108',
    address: 'Av. Tullumayo 123',
    ...WANCHAQ,
  },
  ...overrides,
});

describe('Búsqueda de convocatorias (adaptador TypeORM)', () => {
  let dataSource: DataSource;
  let opportunities: TypeOrmOpportunityRepository;
  let organizations: TypeOrmOrganizationRepository;
  let search: TypeOrmOpportunitySearch;
  let org: Organization;
  let published = 0;
  const today = () => limaDate(new Date());

  const criteria = (
    overrides: Partial<SearchCriteria> = {},
  ): SearchCriteria => ({
    text: null,
    categories: [],
    modalities: [],
    timeSlots: [],
    from: null,
    to: null,
    area: null,
    includeRemote: false,
    near: null,
    today: today(),
    page: 1,
    pageSize: 20,
    ...overrides,
  });

  /** Published in order: the last one is the newest. */
  async function publish(input: OpportunityInput, organizationId = org.id) {
    const now = new Date(Date.now() + ++published * 1000);
    const opportunity = Opportunity.createDraft({
      id: crypto.randomUUID(),
      organizationId,
      createdBy: crypto.randomUUID(),
      input,
      now,
    });
    opportunity.publish(now);
    await opportunities.insert(opportunity);
    return opportunity;
  }

  const titles = async (overrides: Partial<SearchCriteria> = {}) =>
    (await search.search(criteria(overrides))).items.map((item) => item.title);

  beforeAll(async () => {
    dataSource = await createTestDataSource().initialize();
    opportunities = new TypeOrmOpportunityRepository(dataSource);
    organizations = new TypeOrmOrganizationRepository(dataSource);
    search = new TypeOrmOpportunitySearch(dataSource);
  });

  beforeEach(async () => {
    await truncateIdentityTables(dataSource);
    org = Organization.create({
      id: crypto.randomUUID(),
      name: 'Techo Perú',
      now: new Date(),
    });
    await organizations.insert(org);
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  it('Búsqueda sin filtros: visibles, de la más reciente a la más antigua', async () => {
    await publish(base({ title: 'Primera' }));
    await publish(base({ title: 'Segunda' }));
    const draft = Opportunity.createDraft({
      id: crypto.randomUUID(),
      organizationId: org.id,
      createdBy: crypto.randomUUID(),
      input: base({ title: 'Borrador' }),
      now: new Date(),
    });
    await opportunities.insert(draft);

    const page = await search.search(criteria());
    expect(page.total).toBe(2);
    expect(page.items.map((item) => item.title)).toEqual([
      'Segunda',
      'Primera',
    ]);
    expect(page.items[0]).toMatchObject({
      category: 'education',
      timeSlots: ['weekends'],
      startDate: daysFromToday(10),
      organization: { id: org.id, name: 'Techo Perú' },
      place: { district: 'Wanchaq', province: 'Cusco', department: 'Cusco' },
      point: WANCHAQ,
      distanceKm: null,
    });
  });

  it('Búsqueda por texto: sin tildes ni mayúsculas, en título, descripción y habilidades', async () => {
    await publish(base({ title: 'Apoyo en educación inicial' }));
    await publish(
      base({
        title: 'Brigada',
        description: 'Talleres de LECTURA en voz alta',
      }),
    );
    await publish(
      base({
        title: 'Huerto',
        category: 'environment',
        skills: ['Jardinería'],
      }),
    );

    expect(await titles({ text: 'educacion' })).toEqual([
      'Apoyo en educación inicial',
    ]);
    expect(await titles({ text: 'lectura' })).toEqual(['Brigada']);
    expect(await titles({ text: 'jardineria' })).toEqual(['Huerto']);
  });

  it('Varios filtros combinados y Filtro por franja horaria', async () => {
    await publish(base({ title: 'Educación sábados' }));
    await publish(
      base({ title: 'Educación mañanas', timeSlots: ['weekday_mornings'] }),
    );
    await publish(base({ title: 'Salud sábados', category: 'health' }));
    await publish(base({ title: 'Educación virtual', modality: 'remote' }));

    expect(
      await titles({
        categories: ['education'],
        modalities: ['in_person'],
        timeSlots: ['weekends'],
      }),
    ).toEqual(['Educación sábados']);
    expect(
      await titles({ timeSlots: ['weekday_mornings', 'weekday_evenings'] }),
    ).toEqual(['Educación mañanas']);
  });

  it('cruza el periodo de la convocatoria con las fechas pedidas', async () => {
    await publish(
      base({
        title: 'Pronto',
        startDate: daysFromToday(5),
        endDate: daysFromToday(10),
      }),
    );
    await publish(
      base({
        title: 'Después',
        startDate: daysFromToday(40),
        endDate: daysFromToday(60),
      }),
    );

    expect(
      await titles({ from: daysFromToday(1), to: daysFromToday(7) }),
    ).toEqual(['Pronto']);
    expect(await titles({ from: daysFromToday(50) })).toEqual(['Después']);
  });

  it('Filtro por departamento y Virtuales excluidas por defecto', async () => {
    await publish(base({ title: 'Cusco' }));
    await publish(
      base({
        title: 'Lima',
        location: {
          districtCode: '150122',
          address: 'Av. Larco 100',
          lat: -12.121667,
          lng: -77.029722,
        },
      }),
    );
    await publish(base({ title: 'Virtual', modality: 'remote' }));

    const cusco = { level: 'department' as const, code: '08' };
    expect(await titles({ area: cusco })).toEqual(['Cusco']);
    expect(await titles({ area: cusco, includeRemote: true })).toEqual([
      'Virtual',
      'Cusco',
    ]);
    expect(
      await titles({ area: { level: 'district', code: '150122' } }),
    ).toEqual(['Lima']);
    expect(await titles({ area: { level: 'province', code: '0801' } })).toEqual(
      ['Cusco'],
    );
  });

  it('Fuera del radio elegido: ordena por distancia y deja fuera la que está a ~15 km', async () => {
    await publish(base({ title: 'En Wanchaq' }));
    await publish(
      base({
        title: 'Centro de Cusco',
        location: {
          districtCode: '080101',
          address: 'Plaza de Armas',
          lat: -13.516667,
          lng: -71.978333,
        },
      }),
    );
    await publish(
      base({
        title: 'A 15 km',
        location: {
          districtCode: '080101',
          address: 'Afueras',
          lat: -13.386389,
          lng: -71.966667,
        },
      }),
    );
    await publish(base({ title: 'Virtual', modality: 'remote' }));

    const near10 = await search.search(
      criteria({ near: { point: WANCHAQ, radiusKm: 10 } }),
    );
    expect(near10.items.map((item) => [item.title, item.distanceKm])).toEqual([
      ['En Wanchaq', 0],
      ['Centro de Cusco', 1.4],
    ]);
    expect(near10.total).toBe(2);

    expect(await titles({ near: { point: WANCHAQ, radiusKm: 25 } })).toEqual([
      'En Wanchaq',
      'Centro de Cusco',
      'A 15 km',
    ]);
  });

  it('Organización desactivada y Organización reactivada', async () => {
    await publish(base({ title: 'De Techo' }));
    org.deactivate();
    await organizations.update(org);
    expect(await titles()).toEqual([]);

    org.activate();
    await organizations.update(org);
    expect(await titles()).toEqual(['De Techo']);
  });

  it('Convocatoria dada de baja o vencida excluida', async () => {
    const removed = await publish(base({ title: 'Dada de baja' }));
    removed.remove(
      {
        reason: 'Denuncia confirmada',
        origin: 'report',
        actorId: crypto.randomUUID(),
      },
      new Date(),
    );
    await opportunities.update(removed);
    const expired = await publish(base({ title: 'Vencida' }));
    await dataSource.query(
      `UPDATE opportunities SET end_date = $1 WHERE id = $2`,
      [daysFromToday(-2), expired.id],
    );
    await publish(base({ title: 'Vigente' }));

    expect(await titles()).toEqual(['Vigente']);
    expect(await search.findVisible(removed.id, today(), null)).toBeNull();
    expect(await search.findVisible(expired.id, today(), null)).toBeNull();
  });

  it('el detalle trae los datos públicos, la galería y la distancia', async () => {
    const opportunity = Opportunity.createDraft({
      id: crypto.randomUUID(),
      organizationId: org.id,
      createdBy: crypto.randomUUID(),
      input: base(),
      now: new Date(),
    });
    opportunity.addImage(
      { id: crypto.randomUUID(), kind: 'cover', publicId: 'opp/cover' },
      new Date(),
    );
    opportunity.addImage(
      { id: crypto.randomUUID(), kind: 'gallery', publicId: 'opp/g0' },
      new Date(),
    );
    opportunity.addImage(
      { id: crypto.randomUUID(), kind: 'gallery', publicId: 'opp/g1' },
      new Date(),
    );
    opportunity.publish(new Date());
    await opportunities.insert(opportunity);

    const detail = await search.findVisible(opportunity.id, today(), {
      lat: -13.516667,
      lng: -71.978333,
    });
    expect(detail).toMatchObject({
      description: 'Reforzamiento de matemática.',
      requirements: 'Mayor de 18 años.',
      address: 'Av. Tullumayo 123',
      coverPublicId: 'opp/cover',
      galleryPublicIds: ['opp/g0', 'opp/g1'],
      distanceKm: 1.4,
    });
    expect(await search.visibleOfOrganization(org.id, today())).toHaveLength(1);
  });

  it('lee el distrito escrito en el perfil del voluntario', async () => {
    const users = new TypeOrmUserRepository(dataSource);
    const withDistrict = User.registerVolunteer({
      id: crypto.randomUUID(),
      email: Email.create('ana@correo.com'),
      name: PersonName.create('Ana', 'Torres'),
      passwordHash: 'hash',
      consentVersion: '2026-10',
      now: new Date(),
    });
    const withoutDistrict = User.registerVolunteer({
      id: crypto.randomUUID(),
      email: Email.create('luis@correo.com'),
      name: PersonName.create('Ana', 'Torres'),
      passwordHash: 'hash',
      consentVersion: '2026-10',
      now: new Date(),
    });
    await users.insert(withDistrict);
    await users.insert(withoutDistrict);
    const insertProfile = (userId: string, district: string | null) =>
      dataSource.query(
        `INSERT INTO profiles (id, user_id, first_name, last_name, document_type, document_number, department, province, district, created_at, updated_at)
         VALUES ($1, $2, 'Ana', 'Quispe', 'dni', '12345678', 'Cusco', 'Cusco', $3, now(), now())`,
        [crypto.randomUUID(), userId, district],
      );
    await insertProfile(withDistrict.id, 'Wánchaq');
    await insertProfile(withoutDistrict.id, null);

    const location = new ProfileVolunteerLocation(dataSource);
    expect(await location.districtOf(withDistrict.id)).toEqual({
      department: 'Cusco',
      province: 'Cusco',
      district: 'Wánchaq',
    });
    expect(await location.districtOf(withoutDistrict.id)).toBeNull();
    expect(await location.districtOf(crypto.randomUUID())).toBeNull();
  });
});
