import { ValidationError } from '../../../../shared/domain/application-error.js';
import { Email } from '../../domain/email.js';
import {
  ConsentVersionMismatchError,
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
} from '../../domain/errors.js';
import {
  CONSENT_VERSION,
  createIdentityHarness,
  createManager,
  type IdentityHarness,
  PASSWORD,
  registerVolunteer,
} from '../testing/identity-harness.js';

let h: IdentityHarness;

beforeEach(() => {
  h = createIdentityHarness();
});

describe('Registro de voluntario', () => {
  it('Registro exitoso: crea la cuenta con rol volunteer, fecha y versión, sin tokens', async () => {
    const result = await h.registerVolunteer.execute({
      email: 'Ana@Correo.com',
      password: PASSWORD,
      firstName: 'Ana',
      lastName: 'Torres',
      consentAccepted: true,
      consentVersion: CONSENT_VERSION,
    });

    expect(result).toBeUndefined();
    const user = await h.users.findByEmail(Email.create('ana@correo.com'));
    expect(user?.toProps()).toMatchObject({
      role: 'volunteer',
      isActive: true,
      consentVersion: CONSENT_VERSION,
      consentAcceptedAt: h.clock.now(),
    });
    expect(h.refreshTokens.rows.size).toBe(0);
  });

  it('Correo ya registrado: rechaza con EMAIL_ALREADY_REGISTERED', async () => {
    await registerVolunteer(h, 'ana@correo.com');

    await expect(
      registerVolunteer(h, 'ANA@correo.com '),
    ).rejects.toBeInstanceOf(EmailAlreadyRegisteredError);
  });

  it('Registro sin aceptar el consentimiento: VALIDATION_ERROR y no crea la cuenta', async () => {
    await expect(
      h.registerVolunteer.execute({
        email: 'ana@correo.com',
        password: PASSWORD,
        firstName: 'Ana',
        lastName: 'Torres',
        consentAccepted: false,
        consentVersion: CONSENT_VERSION,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(h.users.rows.size).toBe(0);
  });

  it('Versión del consentimiento que no es la vigente: CONSENT_VERSION_MISMATCH', async () => {
    await expect(
      h.registerVolunteer.execute({
        email: 'ana@correo.com',
        password: PASSWORD,
        firstName: 'Ana',
        lastName: 'Torres',
        consentAccepted: true,
        consentVersion: '2025-01',
      }),
    ).rejects.toBeInstanceOf(ConsentVersionMismatchError);
    expect(h.users.rows.size).toBe(0);
  });
});

describe('Inicio de sesión', () => {
  it('Login exitoso: devuelve tokens y los datos del usuario', async () => {
    await registerVolunteer(h, 'ana@correo.com');

    const result = await h.login.execute({
      email: 'Ana@Correo.com',
      password: PASSWORD,
    });

    expect(result.accessToken).toMatch(/^access:.+:volunteer:-$/);
    expect(result.refreshToken).toBeTruthy();
    expect(result.user).toMatchObject({
      email: 'ana@correo.com',
      role: 'volunteer',
      organization: null,
    });
  });

  it('Credenciales inválidas: mismo error para contraseña incorrecta y correo inexistente', async () => {
    await registerVolunteer(h, 'ana@correo.com');

    await expect(
      h.login.execute({ email: 'ana@correo.com', password: 'otra-contrasena' }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    await expect(
      h.login.execute({ email: 'nadie@correo.com', password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
    // The unknown email was still compared against a dummy hash.
    expect(h.hasher.verifiedWithoutHash).toBe(1);
  });

  it('Credenciales inválidas: una cuenta que aún no definió su contraseña', async () => {
    await h.createOrganization.execute({
      name: 'Techo Perú',
      managerEmail: 'gestor@techo.org',
      managerFirstName: 'Gestor',
      managerLastName: 'Pérez',
    });

    await expect(
      h.login.execute({ email: 'gestor@techo.org', password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('Cuenta desactivada: mismo error genérico', async () => {
    await registerVolunteer(h, 'ana@correo.com');
    const [user] = h.users.rows.values();
    await h.changeUserStatus.execute({ id: user.id, isActive: false });

    await expect(
      h.login.execute({ email: 'ana@correo.com', password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('Gestor de una organización desactivada: mismo error genérico', async () => {
    const organization = await createManager(h, 'gestor@techo.org');
    await h.changeOrganizationStatus.execute({
      id: organization.id,
      isActive: false,
    });

    await expect(
      h.login.execute({ email: 'gestor@techo.org', password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('Token de un gestor: lleva su rol y el id de su organización', async () => {
    const organization = await createManager(h, 'gestor@techo.org');

    const result = await h.login.execute({
      email: 'gestor@techo.org',
      password: PASSWORD,
    });

    expect(result.accessToken).toBe(
      `access:${result.user.id}:manager:${organization.id}`,
    );
    expect(result.user.organization).toEqual({
      id: organization.id,
      name: 'Techo Perú',
    });
  });
});

describe('Renovación de sesión con rotación', () => {
  const loginAna = async () => {
    await registerVolunteer(h, 'ana@correo.com');
    return h.login.execute({ email: 'ana@correo.com', password: PASSWORD });
  };

  it('Renovación exitosa: nuevo par de tokens y el anterior queda reemplazado', async () => {
    const session = await loginAna();

    const renewed = await h.refreshSession.execute({
      refreshToken: session.refreshToken,
    });

    expect(renewed.refreshToken).not.toBe(session.refreshToken);
    const previous = await h.refreshTokens.findByHash(
      h.tokens.hashOpaqueToken(session.refreshToken),
    );
    expect(previous?.toProps().replacedAt).toEqual(h.clock.now());
    const next = await h.refreshTokens.findByHash(
      h.tokens.hashOpaqueToken(renewed.refreshToken),
    );
    expect(next?.familyId).toBe(previous?.familyId);
  });

  it('Refresh token revocado o expirado: INVALID_REFRESH_TOKEN', async () => {
    const session = await loginAna();

    await expect(
      h.refreshSession.execute({ refreshToken: 'desconocido' }),
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);

    h.clock.advance(7 * 24 * 60 * 60 * 1000);
    await expect(
      h.refreshSession.execute({ refreshToken: session.refreshToken }),
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });

  it('Cuenta u organización desactivada: rechaza la renovación', async () => {
    const organization = await createManager(h, 'gestor@techo.org');
    const session = await h.login.execute({
      email: 'gestor@techo.org',
      password: PASSWORD,
    });
    // Deactivate directly, without the use case that would revoke the tokens.
    const stored = await h.organizations.findById(organization.id);
    stored!.deactivate();
    await h.organizations.update(stored!);

    await expect(
      h.refreshSession.execute({ refreshToken: session.refreshToken }),
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });
});

describe('Reuso de un refresh token reemplazado', () => {
  it('Reuso dentro del margen: entrega un nuevo par sin revocar la sesión', async () => {
    await registerVolunteer(h, 'ana@correo.com');
    const session = await h.login.execute({
      email: 'ana@correo.com',
      password: PASSWORD,
    });
    const renewed = await h.refreshSession.execute({
      refreshToken: session.refreshToken,
    });

    h.clock.advance(29_000);
    const fromOtherTab = await h.refreshSession.execute({
      refreshToken: session.refreshToken,
    });

    expect(fromOtherTab.refreshToken).toBeTruthy();
    await expect(
      h.refreshSession.execute({ refreshToken: renewed.refreshToken }),
    ).resolves.toBeTruthy();
  });

  it('Reuso fuera del margen: rechaza y revoca todas las sesiones de la cuenta', async () => {
    await registerVolunteer(h, 'ana@correo.com');
    const session = await h.login.execute({
      email: 'ana@correo.com',
      password: PASSWORD,
    });
    const otherDevice = await h.login.execute({
      email: 'ana@correo.com',
      password: PASSWORD,
    });
    await h.refreshSession.execute({ refreshToken: session.refreshToken });

    h.clock.advance(31_000);
    await expect(
      h.refreshSession.execute({ refreshToken: session.refreshToken }),
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);

    const [user] = h.users.rows.values();
    expect(h.refreshTokens.activeFor(user.id)).toEqual([]);
    await expect(
      h.refreshSession.execute({ refreshToken: otherDevice.refreshToken }),
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });
});

describe('Cierre de sesión', () => {
  let session: { refreshToken: string };

  beforeEach(async () => {
    await registerVolunteer(h, 'ana@correo.com');
    session = await h.login.execute({
      email: 'ana@correo.com',
      password: PASSWORD,
    });
  });

  it('Logout exitoso: las renovaciones posteriores con ese token son rechazadas', async () => {
    await h.logout.execute({ refreshToken: session.refreshToken });

    await expect(
      h.refreshSession.execute({ refreshToken: session.refreshToken }),
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });

  it('Logout con el access token expirado: solo necesita el refresh token', async () => {
    h.clock.advance(16 * 60 * 1000);

    await expect(
      h.logout.execute({ refreshToken: session.refreshToken }),
    ).resolves.toBeUndefined();
    const [user] = h.users.rows.values();
    expect(h.refreshTokens.activeFor(user.id)).toEqual([]);
  });

  it('Logout repetido: no es un error', async () => {
    await h.logout.execute({ refreshToken: session.refreshToken });

    await expect(
      h.logout.execute({ refreshToken: session.refreshToken }),
    ).resolves.toBeUndefined();
    await expect(
      h.logout.execute({ refreshToken: 'desconocido' }),
    ).resolves.toBeUndefined();
  });

  it('cierra toda la sesión: un token anterior dentro del margen tampoco renueva', async () => {
    const renewed = await h.refreshSession.execute({
      refreshToken: session.refreshToken,
    });
    await h.logout.execute({ refreshToken: renewed.refreshToken });

    await expect(
      h.refreshSession.execute({ refreshToken: session.refreshToken }),
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
  });

  // "Access token emitido antes del logout": the access token is a stateless
  // JWT, so logout cannot invalidate it; covered by the e2e flow.
});

describe('Consulta de la sesión actual', () => {
  it('Consulta de un gestor: incluye su organización', async () => {
    const organization = await createManager(h, 'gestor@techo.org');
    const { user } = await h.login.execute({
      email: 'gestor@techo.org',
      password: PASSWORD,
    });

    const session = await h.getCurrentSession.execute({
      userId: user.id,
      role: 'manager',
      orgId: organization.id,
    });

    expect(session).toEqual({
      id: user.id,
      email: 'gestor@techo.org',
      firstName: 'Gestor',
      lastName: 'Pérez',
      needsName: false,
      role: 'manager',
      organization: { id: organization.id, name: 'Techo Perú' },
    });
  });

  it('Consulta de un voluntario: la organización vacía', async () => {
    await registerVolunteer(h, 'ana@correo.com');
    const [user] = h.users.rows.values();

    const session = await h.getCurrentSession.execute({
      userId: user.id,
      role: 'volunteer',
      orgId: null,
    });

    expect(session).toMatchObject({ role: 'volunteer', organization: null });
  });
});
