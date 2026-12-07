import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DataSource } from 'typeorm';
import { createManager, login, register, type Session } from './support/identity.js';
import { adminAndManager, bearer, completeOpportunity, createOpportunityTestApp, type OpportunityTestApp } from './support/opportunity.js';

const lima = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' });
const range = () => `from=${lima.format(new Date())}&to=${lima.format(new Date())}`;

describe('metrics API', () => {
  let t: OpportunityTestApp;
  let admin: Session;
  let manager: Session;
  let volunteer: Session;
  let organizationId: string;

  beforeAll(async () => { t = await createOpportunityTestApp(); });
  beforeEach(async () => {
    await t.reset();
    ({ admin, manager, organizationId } = await adminAndManager(t));
    await register(t, 'voluntaria@correo.com').expect(201);
    volunteer = await login(t, 'voluntaria@correo.com');
  });
  afterAll(async () => { await t.app.close(); });

  it('counts public views idempotently, separates organizations and rejects unauthorized reports', async () => {
    const created = await t.http().post('/opportunities').set('Authorization', bearer(manager)).send(completeOpportunity()).expect(201);
    const id = created.body.id as string;
    await t.http().post(`/opportunities/${id}/publish`).set('Authorization', bearer(manager)).expect(200);

    const visitorId = crypto.randomUUID();
    const eventId = crypto.randomUUID();
    await t.http().post(`/opportunities/${id}/views`).send({ visitorId, eventId }).expect(204);
    await t.http().post(`/opportunities/${id}/views`).send({ visitorId, eventId }).expect(204);
    await t.http().post(`/opportunities/${id}/views`).send({ visitorId, eventId: crypto.randomUUID() }).expect(204);
    await t.http().post(`/opportunities/${crypto.randomUUID()}/views`).send({ visitorId, eventId: crypto.randomUUID() }).expect(404);
    await t.http().post(`/opportunities/${id}/outbound-clicks`).send({ eventId: crypto.randomUUID() }).expect(404);

    await createManager(t, admin, 'gestor-otro@correo.com', 'Otra organización');
    const otherManager = await login(t, 'gestor-otro@correo.com');
    const otherCreated = await t.http().post('/opportunities').set('Authorization', bearer(otherManager))
      .send({ ...completeOpportunity(), title: 'Otra convocatoria' }).expect(201);
    await t.http().post(`/opportunities/${otherCreated.body.id}/publish`).set('Authorization', bearer(otherManager)).expect(200);
    await t.http().post(`/opportunities/${otherCreated.body.id}/views`)
      .send({ visitorId, eventId: crypto.randomUUID() }).expect(204);

    const own = await t.http().get(`/metrics/organization?${range()}`).set('Authorization', bearer(manager)).expect(200);
    expect(own.body.native).toMatchObject({ views: 2, uniqueVisitors: 1, applications: 0 });
    expect(own.body.native.acceptance.rate).toBeNull();
    expect(own.body.native.demand.causes).toContainEqual({ name: 'education', count: 1 });
    expect(own.body.availableFrom.views).toEqual(expect.any(String));
    expect(own.body.external).toBeNull();
    await t.http().get(`/metrics/organization?${range()}`).set('Authorization', bearer(volunteer)).expect(403);
    await t.http().get(`/metrics/admin?${range()}`).set('Authorization', bearer(manager)).expect(403);
    const global = await t.http().get(`/metrics/admin?${range()}`).set('Authorization', bearer(admin)).expect(200);
    expect(global.body.native.views).toBe(3);
    expect(global.body.external).toMatchObject({ views: 0, outboundClicks: 0 });
    const scoped = await t.http().get(`/metrics/admin/organizations/${organizationId}?${range()}`).set('Authorization', bearer(admin)).expect(200);
    expect(scoped.body.native.views).toBe(2);
    const otherOwn = await t.http().get(`/metrics/organization?${range()}`).set('Authorization', bearer(otherManager)).expect(200);
    expect(otherOwn.body.native.views).toBe(1);
    await t.http().get(`/metrics/admin/organizations/${crypto.randomUUID()}?${range()}`).set('Authorization', bearer(admin)).expect(404);

    const rows = await t.app.get(DataSource).query('SELECT visitor_key FROM opportunity_views WHERE opportunity_id = $1', [id]) as Array<{ visitor_key: string }>;
    expect(rows).toHaveLength(2);
    expect(rows[0].visitor_key.trim()).not.toBe(visitorId);
  });

  it('attributes an application only after a direct recommendation click and updates current outcomes', async () => {
    await t.http().put('/perfil').set('Authorization', bearer(volunteer)).send({
      firstName: 'Ana', lastName: 'Quispe', documentType: 'dni', documentNumber: '12345678',
      birthDate: '1999-05-10', department: 'Cusco', province: 'Cusco', district: 'Wánchaq',
      skills: [{ label: 'Matemática', source: 'catalog' }], interests: ['educacion'],
      experience: 'Apoyo escolar', bio: 'Me gusta enseñar', availability: 'weekends',
    }).expect(200);
    const created = await t.http().post('/opportunities').set('Authorization', bearer(manager)).send(completeOpportunity()).expect(201);
    const id = created.body.id as string;
    await t.http().post(`/opportunities/${id}/publish`).set('Authorization', bearer(manager)).expect(200);
    const recommendationId = crypto.randomUUID();
    await t.app.get(DataSource).query(
      'INSERT INTO recommendations (id, volunteer_id, opportunity_id, score, components, model_version, created_at) VALUES ($1, $2, $3, 80, $4, $5, now())',
      [recommendationId, volunteer.user.id, id, '{}', 'content-v1.1'],
    );
    await t.http().post(`/opportunities/${id}/applications`).set('Authorization', bearer(volunteer))
      .send({ source: 'recommendation', recommendationId }).expect(400);
    await t.http().post(`/recommendations/${recommendationId}/click`).set('Authorization', bearer(volunteer)).expect(204);
    const applied = await t.http().post(`/opportunities/${id}/applications`).set('Authorization', bearer(volunteer))
      .send({ source: 'recommendation', recommendationId }).expect(201);
    await t.http().post(`/opportunities/${id}/applications`).set('Authorization', bearer(volunteer))
      .send({ source: 'recommendation', recommendationId }).expect(409);
    const before = await t.http().get(`/metrics/organization?${range()}`).set('Authorization', bearer(manager)).expect(200);
    expect(before.body.native.matching).toMatchObject({ impressions: 1, clicks: 1, attributedApplications: 1, attributedAcceptances: 0 });
    expect(before.body.native.acceptance.rate).toBeNull();
    await t.http().patch(`/applications/${applied.body.id}/status`).set('Authorization', bearer(manager)).send({ status: 'in_review' }).expect(200);
    await t.http().patch(`/applications/${applied.body.id}/status`).set('Authorization', bearer(manager)).send({ status: 'accepted' }).expect(200);
    const after = await t.http().get(`/metrics/organization?${range()}`).set('Authorization', bearer(manager)).expect(200);
    expect(after.body.native.matching).toMatchObject({ attributedAcceptances: 1, acceptanceConversion: { numerator: 1, denominator: 1, rate: 1 } });
    expect(after.body.native.acceptance).toEqual({ numerator: 1, denominator: 1, rate: 1 });
  });

  it('keeps external views and official-site exits separate from internal applications', async () => {
    const id = crypto.randomUUID();
    await t.app.get(DataSource).query(
      `INSERT INTO opportunities (id, status, title, origin, institution_name, official_url, source, source_key, created_at, updated_at)
       VALUES ($1::uuid, 'published', 'Beca externa', 'external', 'Universidad', 'https://example.org/beca', 'test', $1::text, now(), now())`,
      [id],
    );
    const visitorId = crypto.randomUUID();
    await t.http().post(`/opportunities/${id}/views`).send({ eventId: crypto.randomUUID(), visitorId }).expect(204);
    const exitId = crypto.randomUUID();
    await t.http().post(`/opportunities/${id}/outbound-clicks`).send({ eventId: exitId }).expect(204);
    await t.http().post(`/opportunities/${id}/outbound-clicks`).send({ eventId: exitId }).expect(204);
    const global = await t.http().get(`/metrics/admin?${range()}`).set('Authorization', bearer(admin)).expect(200);
    expect(global.body.external).toEqual({ views: 1, uniqueVisitors: 1, outboundClicks: 1 });
    expect(global.body.native.applications).toBe(0);
    const own = await t.http().get(`/metrics/organization?${range()}`).set('Authorization', bearer(manager)).expect(200);
    expect(own.body.native.views).toBe(0);
    expect(own.body.external).toBeNull();
  });
});
