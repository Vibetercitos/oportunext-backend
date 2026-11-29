import {
  ADMIN,
  bearer,
  createIdentityTestApp,
  createManager,
  type IdentityTestApp,
  login,
  register,
  seedAdmin,
  type Session,
} from './support/identity.js';

describe('Contrato de la API de perfil de organización (e2e)', () => {
  let t: IdentityTestApp;
  let admin: Session;

  beforeAll(async () => {
    t = await createIdentityTestApp();
  });

  beforeEach(async () => {
    await t.reset();
    await seedAdmin(t);
    admin = await login(t, ADMIN.email, ADMIN.password);
  });

  afterAll(async () => {
    await t.app.close();
  });

  describe('GET /organizaciones/:id', () => {
    it('cualquier rol autenticado ve el perfil', async () => {
      const organization = await createManager(t, admin, 'gestor@techo.org');
      await register(t, 'ana@correo.com').expect(201);
      const volunteer = await login(t, 'ana@correo.com');

      const response = await t
        .http()
        .get(`/organizaciones/${organization.id}`)
        .set('Authorization', bearer(volunteer))
        .expect(200);

      expect(response.body).toMatchObject({
        id: organization.id,
        name: 'Techo Perú',
        description: null,
        logoUrl: null,
        galleryUrls: [],
        socialLinks: [],
        publishedOpportunities: [],
      });
    });

    it('organización inexistente: NOT_FOUND', async () => {
      await register(t, 'ana@correo.com').expect(201);
      const volunteer = await login(t, 'ana@correo.com');

      await t
        .http()
        .get(`/organizaciones/${crypto.randomUUID()}`)
        .set('Authorization', bearer(volunteer))
        .expect(404);
    });
  });

  describe('PUT /organizaciones/:id', () => {
    it('el gestor edita el perfil de su propia organización', async () => {
      const organization = await createManager(t, admin, 'gestor@techo.org');
      const manager = await login(t, 'gestor@techo.org');

      const response = await t
        .http()
        .put(`/organizaciones/${organization.id}`)
        .set('Authorization', bearer(manager))
        .send({
          description: 'Apoyamos campañas comunitarias',
          causes: ['education', 'animals'],
          department: 'Lima',
          province: 'Lima',
          district: 'Miraflores',
          socialLinks: ['https://instagram.com/techo'],
        })
        .expect(200);

      expect(response.body).toMatchObject({
        description: 'Apoyamos campañas comunitarias',
        causes: ['education', 'animals'],
        category: 'education',
        department: 'Lima',
        province: 'Lima',
        district: 'Miraflores',
        socialLinks: ['https://instagram.com/techo'],
      });
    });

    it('un gestor no puede editar otra organización: 403 FORBIDDEN', async () => {
      const organization = await createManager(t, admin, 'gestor@techo.org');
      await createManager(t, admin, 'gestor2@manos.org', 'Manos Unidas');
      const otherManager = await login(t, 'gestor2@manos.org');

      const response = await t
        .http()
        .put(`/organizaciones/${organization.id}`)
        .set('Authorization', bearer(otherManager))
        .send({ description: 'intento no autorizado' })
        .expect(403);
      expect(response.body.code).toBe('FORBIDDEN');
    });

    it('un voluntario no puede editar: 403', async () => {
      const organization = await createManager(t, admin, 'gestor@techo.org');
      await register(t, 'ana@correo.com').expect(201);
      const volunteer = await login(t, 'ana@correo.com');

      await t
        .http()
        .put(`/organizaciones/${organization.id}`)
        .set('Authorization', bearer(volunteer))
        .send({ description: 'intento' })
        .expect(403);
    });

    it('rechaza una categoría demasiado corta: 400 VALIDATION_ERROR', async () => {
      const organization = await createManager(t, admin, 'gestor@techo.org');
      const manager = await login(t, 'gestor@techo.org');

      const response = await t
        .http()
        .put(`/organizaciones/${organization.id}`)
        .set('Authorization', bearer(manager))
        .send({ category: 'A' })
        .expect(400);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    });

    it('rubro: fuera del catálogo o más de 3 causas es 400; el formato anterior se traduce', async () => {
      const organization = await createManager(t, admin, 'gestor@techo.org');
      const manager = await login(t, 'gestor@techo.org');
      const put = (body: object) =>
        t.http().put(`/organizaciones/${organization.id}`).set('Authorization', bearer(manager)).send(body);

      const outside = await put({ causes: ['deporte'] }).expect(400);
      expect(outside.body.fields).toEqual([expect.objectContaining({ field: 'causes.0' })]);
      const tooMany = await put({ causes: ['education', 'health', 'culture', 'food'] }).expect(400);
      expect(tooMany.body.fields).toEqual([expect.objectContaining({ field: 'causes' })]);

      const legacy = await put({ category: 'salud' }).expect(200);
      expect(legacy.body).toMatchObject({ causes: ['health'], category: 'health' });
    });
  });

  describe('Subida de logo y galería', () => {
    it('sube, confirma y reemplaza el logo', async () => {
      const organization = await createManager(t, admin, 'gestor@techo.org');
      const manager = await login(t, 'gestor@techo.org');

      const upload = await t
        .http()
        .post(`/organizaciones/${organization.id}/imagenes/upload-url`)
        .set('Authorization', bearer(manager))
        .send({
          type: 'logo',
          fileName: 'logo.webp',
          contentType: 'image/webp',
          sizeBytes: 1000,
        })
        .expect(201);

      const confirmed = await t
        .http()
        .post(`/organizaciones/${organization.id}/imagenes/logo/confirmar`)
        .set('Authorization', bearer(manager))
        .send({ key: upload.body.key })
        .expect(201);

      expect(confirmed.body.logoUrl).toBeTruthy();
    });

    it('sube y confirma imágenes de galería hasta el máximo', async () => {
      const organization = await createManager(t, admin, 'gestor@techo.org');
      const manager = await login(t, 'gestor@techo.org');

      let last;
      for (let i = 0; i < 12; i++) {
        const upload = await t
          .http()
          .post(`/organizaciones/${organization.id}/imagenes/upload-url`)
          .set('Authorization', bearer(manager))
          .send({
            type: 'gallery',
            fileName: `foto-${i}.webp`,
            contentType: 'image/webp',
            sizeBytes: 1000,
          })
          .expect(201);
        last = await t
          .http()
          .post(`/organizaciones/${organization.id}/imagenes/galeria/confirmar`)
          .set('Authorization', bearer(manager))
          .send({ key: upload.body.key })
          .expect(201);
      }
      expect(last!.body.galleryUrls).toHaveLength(12);

      const extraUpload = await t
        .http()
        .post(`/organizaciones/${organization.id}/imagenes/upload-url`)
        .set('Authorization', bearer(manager))
        .send({
          type: 'gallery',
          fileName: 'foto-extra.webp',
          contentType: 'image/webp',
          sizeBytes: 1000,
        })
        .expect(201);
      const response = await t
        .http()
        .post(`/organizaciones/${organization.id}/imagenes/galeria/confirmar`)
        .set('Authorization', bearer(manager))
        .send({ key: extraUpload.body.key })
        .expect(400);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    });

    it('un gestor no puede subir imágenes a otra organización: 403', async () => {
      await createManager(t, admin, 'gestor@techo.org');
      const otherOrganization = await createManager(
        t,
        admin,
        'gestor2@manos.org',
        'Manos Unidas',
      );
      const manager = await login(t, 'gestor@techo.org');

      await t
        .http()
        .post(`/organizaciones/${otherOrganization.id}/imagenes/upload-url`)
        .set('Authorization', bearer(manager))
        .send({
          type: 'logo',
          fileName: 'logo.webp',
          contentType: 'image/webp',
          sizeBytes: 1000,
        })
        .expect(403);
    });
  });
});
