import {
  bearer,
  createIdentityTestApp,
  type IdentityTestApp,
  login,
  register,
} from './support/identity.js';

describe('Contrato de la API de perfiles (e2e)', () => {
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

  async function volunteer() {
    await register(t, 'ana@correo.com').expect(201);
    return login(t, 'ana@correo.com');
  }

  const completeProfile = {
    firstName: 'Ana Maria',
    lastName: 'Torres Ruiz',
    documentType: 'dni',
    documentNumber: '12345678',
    birthDate: '1998-04-12',
    department: 'Lima',
    province: 'Lima',
    district: 'Miraflores',
    skills: [
      { label: 'Fotografia', source: 'catalog' },
      { label: 'Organizacion de rifas', source: 'free_text' },
    ],
    interests: ['educacion', 'medio_ambiente'],
    experience: 'He apoyado campanas comunitarias.',
    bio: 'Me interesa colaborar en proyectos educativos.',
    availability: 'weekends',
  };

  it('GET /perfil devuelve perfil vacío cuando aún no existe', async () => {
    const session = await volunteer();

    const response = await t
      .http()
      .get('/perfil')
      .set('Authorization', bearer(session))
      .expect(200);

    expect(response.body).toMatchObject({
      id: null,
      userId: session.user.id,
      isComplete: false,
      hasCv: false,
    });
    // The account already has names from the registration.
    expect(response.body).toMatchObject({ firstName: 'Ana', lastName: 'Torres' });
    expect(response.body.missingFields).toEqual(
      expect.arrayContaining(['documentType', 'documentNumber']),
    );
    expect(response.body.missingFields).not.toContain('firstName');
    expect(response.body.missingFields).not.toContain('profilePhoto');
  });

  it('PUT /perfil guarda mínimos duros y reporta campos faltantes', async () => {
    const session = await volunteer();

    const response = await t
      .http()
      .put('/perfil')
      .set('Authorization', bearer(session))
      .send({
        firstName: 'Ana',
        lastName: 'Torres',
        documentType: 'dni',
        documentNumber: '12345678',
      })
      .expect(200);

    expect(response.body).toMatchObject({
      firstName: 'Ana',
      lastName: 'Torres',
      documentType: 'dni',
      documentNumber: '12345678',
      isComplete: false,
    });
    expect(response.body.missingFields).toContain('birthDate');
  });

  it('PUT /perfil rechaza perfil sin mínimos duros', async () => {
    const session = await volunteer();

    const response = await t
      .http()
      .put('/perfil')
      .set('Authorization', bearer(session))
      .send({ firstName: 'Ana' })
      .expect(400);

    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(response.body.fields.map((field: { field: string }) => field.field)).toEqual(
      expect.arrayContaining(['documentType', 'documentNumber']),
    );

    // Names come both or neither.
    const onlyFirstName = await t
      .http()
      .put('/perfil')
      .set('Authorization', bearer(session))
      .send({ firstName: 'Ana', documentType: 'dni', documentNumber: '12345678' })
      .expect(400);
    expect(onlyFirstName.body.fields).toEqual([expect.objectContaining({ field: 'lastName' })]);
  });

  it('PUT /perfil: intereses del catálogo de causas; los códigos anteriores se traducen y uno desconocido es 400', async () => {
    const session = await volunteer();
    const put = (interests: string[]) =>
      t.http().put('/perfil').set('Authorization', bearer(session))
        .send({ documentType: 'dni', documentNumber: '12345678', interests });

    const saved = await put(['animals', 'educacion', 'Medio Ambiente', 'education']).expect(200);
    expect(saved.body.interests).toEqual(['animals', 'education', 'environment']);

    const invalid = await put(['deporte']).expect(400);
    expect(invalid.body.fields).toEqual([expect.objectContaining({ field: 'interests.0' })]);
    const kept = await t.http().get('/perfil').set('Authorization', bearer(session)).expect(200);
    expect(kept.body.interests).toEqual(['animals', 'education', 'environment']);
  });

  it('PUT /perfil sin nombres usa los de la cuenta, y con nombres renombra la cuenta', async () => {
    const session = await volunteer();
    const withoutNames = await t
      .http()
      .put('/perfil')
      .set('Authorization', bearer(session))
      .send({ documentType: 'dni', documentNumber: '12345678' })
      .expect(200);
    expect(withoutNames.body).toMatchObject({ firstName: 'Ana', lastName: 'Torres' });

    const renamed = await t
      .http()
      .put('/perfil')
      .set('Authorization', bearer(session))
      .send({ firstName: 'Ana Lucía', lastName: 'Torres Ruiz', documentType: 'dni', documentNumber: '12345678' })
      .expect(200);
    expect(renamed.body).toMatchObject({ firstName: 'Ana Lucía', lastName: 'Torres Ruiz' });
    const me = await t.http().get('/auth/me').set('Authorization', bearer(session)).expect(200);
    expect(me.body).toMatchObject({ firstName: 'Ana Lucía', lastName: 'Torres Ruiz' });
  });

  it('perfil completo ignora foto, banner, galería y CV', async () => {
    const session = await volunteer();
    const saved = await t
      .http()
      .put('/perfil')
      .set('Authorization', bearer(session))
      .send(completeProfile)
      .expect(200);

    expect(saved.body).toMatchObject({
      isComplete: true,
      missingFields: [],
      profilePhotoUrl: null,
      bannerPhotoUrl: null,
      galleryPhotoUrls: [],
      hasCv: false,
    });

    const own = await t.http().get('/perfil').set('Authorization', bearer(session)).expect(200);
    const guide = await t.http().post('/onboarding/me/actions').set('Authorization', bearer(session))
      .send({ action: 'start' }).expect(200);
    expect(own.body.isComplete).toBe(true);
    expect(guide.body.steps.volunteer_profile).toBe('completed');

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

    const completed = await t
      .http()
      .post('/perfil/imagenes/confirmar')
      .set('Authorization', bearer(session))
      .send({ type: 'profile_photo', key: upload.body.key })
      .expect(201);

    expect(completed.body).toMatchObject({
      isComplete: true,
      missingFields: [],
      bannerPhotoUrl: null,
      galleryPhotoUrls: [],
      hasCv: false,
    });
  });

  it('sube y reemplaza CV manteniendo solo el vigente', async () => {
    const session = await volunteer();
    await t
      .http()
      .put('/perfil')
      .set('Authorization', bearer(session))
      .send(completeProfile)
      .expect(200);

    const first = await t
      .http()
      .post('/perfil/cv/upload-url')
      .set('Authorization', bearer(session))
      .send({ fileName: 'cv.pdf', contentType: 'application/pdf', sizeBytes: 1000 })
      .expect(201);
    await t
      .http()
      .post('/perfil/cv/confirmar')
      .set('Authorization', bearer(session))
      .send({ key: first.body.key })
      .expect(201);

    const second = await t
      .http()
      .post('/perfil/cv/upload-url')
      .set('Authorization', bearer(session))
      .send({ fileName: 'cv-2.pdf', contentType: 'application/pdf', sizeBytes: 1000 })
      .expect(201);
    const response = await t
      .http()
      .post('/perfil/cv/confirmar')
      .set('Authorization', bearer(session))
      .send({ key: second.body.key })
      .expect(201);

    expect(response.body.hasCv).toBe(true);
  });

  it('rechaza CV que no sea PDF', async () => {
    const session = await volunteer();

    const response = await t
      .http()
      .post('/perfil/cv/upload-url')
      .set('Authorization', bearer(session))
      .send({ fileName: 'cv.txt', contentType: 'text/plain', sizeBytes: 1000 })
      .expect(400);

    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(response.body.fields).toContainEqual(
      expect.objectContaining({ field: 'contentType' }),
    );
  });
});
