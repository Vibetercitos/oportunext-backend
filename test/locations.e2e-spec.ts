import {
  bearer,
  createIdentityTestApp,
  type IdentityTestApp,
  login,
  register,
  type Session,
} from './support/identity.js';

/** Reference data loaded by the AddLocations migration (INEI ubigeo). */
describe('Ubicaciones (e2e)', () => {
  let t: IdentityTestApp;
  let session: Session;

  beforeAll(async () => {
    t = await createIdentityTestApp();
    await t.reset();
    await register(t, 'ana@correo.com');
    session = await login(t, 'ana@correo.com');
  });

  afterAll(async () => {
    await t.app.close();
  });

  it('lista los 25 departamentos ordenados alfabéticamente', async () => {
    const response = await t
      .http()
      .get('/locations/departments')
      .set('Authorization', bearer(session))
      .expect(200);

    expect(response.body).toHaveLength(25);
    expect(response.body[0]).toEqual({ code: '01', name: 'Amazonas' });
    expect(response.body).toContainEqual({ code: '08', name: 'Cusco' });
  });

  it('Provincias de un departamento: Cusco', async () => {
    const response = await t
      .http()
      .get('/locations/departments/08/provinces')
      .set('Authorization', bearer(session))
      .expect(200);

    expect(response.body).toHaveLength(13);
    expect(response.body).toContainEqual({ code: '0801', name: 'Cusco' });
  });

  it('lista los distritos de una provincia con su punto central', async () => {
    const response = await t
      .http()
      .get('/locations/provinces/0801/districts')
      .set('Authorization', bearer(session))
      .expect(200);

    expect(response.body).toContainEqual({
      code: '080108',
      name: 'Wanchaq',
      lat: -13.521389,
      lng: -71.966667,
    });
  });

  it('Departamento o provincia inexistente: 404 NOT_FOUND', async () => {
    const department = await t
      .http()
      .get('/locations/departments/99/provinces')
      .set('Authorization', bearer(session))
      .expect(404);
    expect(department.body.code).toBe('NOT_FOUND');

    await t
      .http()
      .get('/locations/provinces/9999/districts')
      .set('Authorization', bearer(session))
      .expect(404);
  });

  it('rechaza un código con formato inválido y exige sesión', async () => {
    await t
      .http()
      .get('/locations/departments/cusco/provinces')
      .set('Authorization', bearer(session))
      .expect(400);
    await t.http().get('/locations/departments').expect(401);
  });
});
