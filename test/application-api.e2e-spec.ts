import { describe, expect, it, beforeAll, beforeEach, afterAll } from 'vitest';
import {
  bearer,
  createIdentityTestApp,
  type IdentityTestApp,
  login,
  register,
} from './support/identity.js';

describe('Contrato de la API de postulaciones (e2e)', () => {
  let t: IdentityTestApp;

  beforeAll(async () => {
    t = await createIdentityTestApp();
  });

  beforeEach(async () => {
    await t.reset();
  });

  afterAll(async () => {
    await t.app.close();
  });

  async function volunteerWithCompleteProfile(email = 'vol@correo.com') {
    await register(t, email).expect(201);
    const session = await login(t, email);

    await t
      .http()
      .put('/perfil')
      .set('Authorization', bearer(session))
      .send({
        firstName: 'Ana Maria',
        lastName: 'Torres Ruiz',
        documentType: 'dni',
        documentNumber: '12345678',
        birthDate: '1998-04-12',
        department: 'Lima',
        province: 'Lima',
        district: 'Miraflores',
        skills: [{ label: 'Fotografia', source: 'catalog' }],
        interests: ['educacion'],
        experience: 'Experiencia en voluntariado',
        bio: 'Bio del voluntario',
        availability: 'weekends',
      })
      .expect(200);

    const upload = await t
      .http()
      .post('/perfil/imagenes/upload-url')
      .set('Authorization', bearer(session))
      .send({
        type: 'profile_photo',
        fileName: 'perfil.webp',
        contentType: 'image/webp',
        sizeBytes: 1000,
      })
      .expect(201);

    await t
      .http()
      .post('/perfil/imagenes/confirmar')
      .set('Authorization', bearer(session))
      .send({ type: 'profile_photo', key: upload.body.key })
      .expect(201);

    return session;
  }

  it('un voluntario con perfil completo postula exitosamente a una convocatoria', async () => {
    const session = await volunteerWithCompleteProfile();
    const opportunityId = crypto.randomUUID();

    const res = await t
      .http()
      .post(`/convocatorias/${opportunityId}/postulaciones`)
      .set('Authorization', bearer(session))
      .expect(201);

    expect(res.body.id).toBeDefined();
    expect(res.body.opportunityId).toBe(opportunityId);
    expect(res.body.status).toBe('submitted');
  });

  it('no se permite postular dos veces a la misma convocatoria', async () => {
    const session = await volunteerWithCompleteProfile();
    const opportunityId = crypto.randomUUID();

    await t
      .http()
      .post(`/convocatorias/${opportunityId}/postulaciones`)
      .set('Authorization', bearer(session))
      .expect(201);

    await t
      .http()
      .post(`/convocatorias/${opportunityId}/postulaciones`)
      .set('Authorization', bearer(session))
      .expect(409);
  });

  it('un voluntario ve la lista de sus postulaciones y puede retirar una postulación enviada', async () => {
    const session = await volunteerWithCompleteProfile();
    const opportunityId = crypto.randomUUID();

    const applyRes = await t
      .http()
      .post(`/convocatorias/${opportunityId}/postulaciones`)
      .set('Authorization', bearer(session))
      .expect(201);

    const listRes = await t
      .http()
      .get('/postulaciones/mias')
      .set('Authorization', bearer(session))
      .expect(200);

    expect(listRes.body.items).toHaveLength(1);
    expect(listRes.body.items[0].id).toBe(applyRes.body.id);

    const withdrawRes = await t
      .http()
      .patch(`/postulaciones/${applyRes.body.id}/retirar`)
      .set('Authorization', bearer(session))
      .expect(200);

    expect(withdrawRes.body.status).toBe('withdrawn');
  });
});
