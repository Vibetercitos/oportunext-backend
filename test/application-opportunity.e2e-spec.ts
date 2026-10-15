import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { login, register } from './support/identity.js';
import {
  adminAndManager,
  bearer,
  completeOpportunity,
  createOpportunityTestApp,
  type OpportunityTestApp,
} from './support/opportunity.js';

describe('postulaciones con convocatorias reales', () => {
  let t: OpportunityTestApp;

  beforeAll(async () => {
    t = await createOpportunityTestApp();
    await t.reset();
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('postula a una convocatoria publicada y lista sus datos reales', async () => {
    const { manager } = await adminAndManager(t);
    await register(t, 'voluntaria@correo.com');
    const volunteer = await login(t, 'voluntaria@correo.com');
    await t.http().put('/perfil').set('Authorization', bearer(volunteer)).send({
      firstName: 'Ana', lastName: 'Torres', documentType: 'dni', documentNumber: '12345678',
      birthDate: '1998-04-12', department: 'Lima', province: 'Lima', district: 'Miraflores',
      skills: [{ label: 'Tutoría', source: 'catalog' }], interests: ['educacion'],
      experience: 'Experiencia en voluntariado', bio: 'Me gusta enseñar', availability: 'weekends',
    }).expect(200);
    const upload = await t.http().post('/perfil/imagenes/upload-url').set('Authorization', bearer(volunteer)).send({
      type: 'profile_photo', fileName: 'foto.webp', contentType: 'image/webp', sizeBytes: 1000,
    }).expect(201);
    await t.http().post('/perfil/imagenes/confirmar').set('Authorization', bearer(volunteer)).send({ type: 'profile_photo', key: upload.body.key }).expect(201);

    const draft = await t.http().post('/opportunities').set('Authorization', bearer(manager)).send(completeOpportunity()).expect(201);
    const id = draft.body.id as string;
    await t.http().post(`/opportunities/${id}/publish`).set('Authorization', bearer(manager)).expect(200);
    await t.http().post(`/opportunities/${id}/applications`).set('Authorization', bearer(volunteer)).expect(201);
    const mine = await t.http().get('/applications/mine').set('Authorization', bearer(volunteer)).expect(200);
    expect(mine.body.items[0]).toMatchObject({
      opportunityId: id,
      status: 'submitted',
      opportunity: { title: 'Apoyo escolar en Wanchaq', organizationName: 'Techo Perú', category: 'education' },
    });
    const ownOpportunities = await t.http().get('/opportunities/mine').set('Authorization', bearer(manager)).expect(200);
    expect(ownOpportunities.body.items[0].applicationCounts).toEqual({ total: 1, pendingReview: 1 });
  });
});
