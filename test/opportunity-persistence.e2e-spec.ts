import type { DataSource } from 'typeorm';
import { Organization } from '../src/modules/identity/domain/organization.js';
import { TypeOrmOrganizationRepository } from '../src/modules/identity/infrastructure/out/persistence/typeorm-organization.repository.js';
import {
  Opportunity,
  type OpportunityInput,
} from '../src/modules/opportunity/domain/opportunity.js';
import { TypeOrmOpportunityQuery } from '../src/modules/opportunity/infrastructure/out/persistence/typeorm-opportunity.query.js';
import { TypeOrmOpportunityRepository } from '../src/modules/opportunity/infrastructure/out/persistence/typeorm-opportunity.repository.js';
import { TypeOrmOrganizationOpportunityMilestone } from '../src/modules/opportunity/infrastructure/out/persistence/typeorm-organization-opportunity-milestone.js';
import {
  createTestDataSource,
  truncateIdentityTables,
} from './support/database.js';

const now = new Date('2026-10-12T15:00:00.000Z');

const complete: OpportunityInput = {
  title: 'Apoyo escolar en Wanchaq',
  description: 'Reforzamiento de matemática para primaria.',
  requirements: 'Mayor de 18 años.',
  category: 'education',
  skills: ['Matemática', 'Paciencia'],
  modality: 'in_person',
  schedule: 'Sábados de 9:00 a 12:00',
  timeSlots: ['weekends'],
  startDate: '2026-11-01',
  endDate: '2026-12-15',
  slots: 10,
  location: {
    districtCode: '080108',
    address: 'Av. Tullumayo 123',
    lat: -13.521389,
    lng: -71.966667,
  },
};

describe('Persistencia de opportunity (adaptadores TypeORM)', () => {
  let dataSource: DataSource;
  let opportunities: TypeOrmOpportunityRepository;
  let queries: TypeOrmOpportunityQuery;
  let organizationId: string;

  const draft = (
    input: OpportunityInput = complete,
    organization = organizationId,
  ) =>
    Opportunity.createDraft({
      id: crypto.randomUUID(),
      organizationId: organization,
      createdBy: crypto.randomUUID(),
      input,
      now,
    });

  beforeAll(async () => {
    dataSource = await createTestDataSource().initialize();
    opportunities = new TypeOrmOpportunityRepository(dataSource);
    queries = new TypeOrmOpportunityQuery(dataSource);
  });

  beforeEach(async () => {
    await truncateIdentityTables(dataSource);
    const organization = Organization.create({
      id: crypto.randomUUID(),
      name: 'Techo Perú',
      now,
    });
    await new TypeOrmOrganizationRepository(dataSource).insert(organization);
    organizationId = organization.id;
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  it('el mapper conserva todos los campos y las imágenes', async () => {
    const opportunity = draft();
    opportunity.addImage(
      { id: crypto.randomUUID(), kind: 'cover', publicId: 'opp/cover' },
      now,
    );
    opportunity.addImage(
      { id: crypto.randomUUID(), kind: 'gallery', publicId: 'opp/g0' },
      now,
    );
    opportunity.addImage(
      { id: crypto.randomUUID(), kind: 'gallery', publicId: 'opp/g1' },
      now,
    );
    await opportunities.insert(opportunity);

    const found = await opportunities.findById(opportunity.id);
    expect(found?.toProps()).toEqual(opportunity.toProps());
  });

  it('detecta solo borradores y publicaciones vigentes de la organización', async () => {
    const date = { now };
    const milestone = new TypeOrmOrganizationOpportunityMilestone(dataSource, { now: () => date.now });
    expect(await milestone.exists(organizationId)).toBe(false);
    const opportunity = draft();
    await opportunities.insert(opportunity);
    expect(await milestone.exists(organizationId)).toBe(true);
    expect(await milestone.exists(crypto.randomUUID())).toBe(false);
    opportunity.publish(now);
    await opportunities.update(opportunity);
    expect(await milestone.exists(organizationId)).toBe(true);
    date.now = new Date('2026-12-16T06:00:00Z');
    expect(await milestone.exists(organizationId)).toBe(false);
    date.now = now;
    await dataSource.query("UPDATE opportunities SET status = 'removed' WHERE id = $1", [opportunity.id]);
    expect(await milestone.exists(organizationId)).toBe(false);
  });

  it('guarda la publicación, la baja y el cambio de imágenes', async () => {
    const opportunity = draft();
    const cover = crypto.randomUUID();
    opportunity.addImage({ id: cover, kind: 'cover', publicId: 'opp/a' }, now);
    await opportunities.insert(opportunity);

    opportunity.publish(now);
    opportunity.addImage(
      { id: crypto.randomUUID(), kind: 'cover', publicId: 'opp/b' },
      now,
    );
    opportunity.remove(
      {
        reason: 'Denuncia confirmada',
        origin: 'report',
        actorId: crypto.randomUUID(),
      },
      now,
    );
    await opportunities.update(opportunity);

    const found = await opportunities.findById(opportunity.id);
    expect(found?.toProps()).toEqual(opportunity.toProps());
    expect(found?.images.map((image) => image.publicId)).toEqual(['opp/b']);
  });

  it('un borrador sin ubicación ni datos opcionales vuelve igual', async () => {
    const opportunity = draft({ title: 'Solo título' });
    await opportunities.insert(opportunity);
    expect((await opportunities.findById(opportunity.id))?.toProps()).toEqual(
      opportunity.toProps(),
    );
  });

  it('la consulta trae la organización y los nombres del distrito', async () => {
    const opportunity = draft();
    await opportunities.insert(opportunity);

    const record = await queries.findById(opportunity.id);
    expect(record).toMatchObject({
      organization: { id: organizationId, name: 'Techo Perú' },
      place: { district: 'Wanchaq', province: 'Cusco', department: 'Cusco' },
    });
    expect(record?.opportunity).toEqual(opportunity.toProps());
  });

  it('filtra por estado calculado y pagina por organización', async () => {
    const other = Organization.create({
      id: crypto.randomUUID(),
      name: 'Otra',
      now,
    });
    await new TypeOrmOrganizationRepository(dataSource).insert(other);

    const open = draft();
    open.publish(now);
    const expired = draft({
      ...complete,
      startDate: '2026-10-12',
      endDate: '2026-10-20',
    });
    expired.publish(now);
    await opportunities.insert(open);
    await opportunities.insert(expired);
    await opportunities.insert(draft({ title: 'Borrador' }));
    await opportunities.insert(draft({ title: 'Ajena' }, other.id));

    const today = '2026-10-25';
    const page = { page: 1, pageSize: 20, today };
    const mine = await queries.listByOrganization(organizationId, page);
    expect(mine.total).toBe(3);

    const published = await queries.listByOrganization(organizationId, {
      ...page,
      status: 'published',
    });
    expect(published.items.map((item) => item.opportunity.id)).toEqual([
      open.id,
    ]);

    const closed = await queries.listByOrganization(organizationId, {
      ...page,
      status: 'closed',
    });
    expect(closed.items.map((item) => item.opportunity.id)).toEqual([
      expired.id,
    ]);

    const all = await queries.listAll({ ...page, pageSize: 2 });
    expect(all).toMatchObject({ total: 4, page: 1, pageSize: 2 });
    expect(all.items).toHaveLength(2);
  });

  it('impide dos imágenes principales en la misma convocatoria', async () => {
    const opportunity = draft();
    await opportunities.insert(opportunity);
    const insertCover = () =>
      dataSource.query(
        `INSERT INTO opportunity_images (id, opportunity_id, kind, public_id, position, created_at)
         VALUES ($1, $2, 'cover', 'x', 0, now())`,
        [crypto.randomUUID(), opportunity.id],
      );
    await insertCover();
    await expect(insertCover()).rejects.toThrow(/UQ_opportunity_images_cover/);
  });
});
