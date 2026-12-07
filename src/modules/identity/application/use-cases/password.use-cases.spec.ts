import { ValidationError } from '../../../../shared/domain/application-error.js';
import {
  InvalidCredentialsError,
  InvalidOrExpiredLinkError,
  InvalidRefreshTokenError,
} from '../../domain/errors.js';
import {
  createIdentityHarness,
  type IdentityHarness,
  PASSWORD,
  registerVolunteer,
} from '../testing/identity-harness.js';

const NEW_PASSWORD = 'Nueva-contrasena-1!';
const HOUR = 60 * 60 * 1000;

let h: IdentityHarness;

beforeEach(() => {
  h = createIdentityHarness();
});

async function managerLink(email = 'gestor@techo.org') {
  await h.createOrganization.execute({
    name: 'Techo Perú',
    managerEmail: email,
    managerFirstName: 'Gestor',
    managerLastName: 'Pérez',
  });
  return h.mailer.lastTo(email)!.token;
}

describe('Verificación de un enlace antes de usarlo', () => {
  it('Enlace vigente: no lo consume', async () => {
    const token = await managerLink();

    await h.verifyLink.execute({ token, type: 'set_password' });
    await h.verifyLink.execute({ token, type: 'set_password' });

    await expect(
      h.setInitialPassword.execute({ token, password: PASSWORD }),
    ).resolves.toBeUndefined();
  });

  it('Enlace no válido: vencido, usado, desconocido o de otro tipo', async () => {
    const token = await managerLink();

    await expect(
      h.verifyLink.execute({ token, type: 'password_reset' }),
    ).rejects.toBeInstanceOf(InvalidOrExpiredLinkError);
    await expect(
      h.verifyLink.execute({ token: 'desconocido', type: 'set_password' }),
    ).rejects.toBeInstanceOf(InvalidOrExpiredLinkError);

    await h.setInitialPassword.execute({ token, password: PASSWORD });
    await expect(
      h.verifyLink.execute({ token, type: 'set_password' }),
    ).rejects.toBeInstanceOf(InvalidOrExpiredLinkError);
  });
});

describe('Primera contraseña de una cuenta creada por el administrador', () => {
  it('Definir la primera contraseña: la cuenta queda lista para iniciar sesión', async () => {
    const token = await managerLink();

    await h.setInitialPassword.execute({ token, password: PASSWORD });

    await expect(
      h.login.execute({ email: 'gestor@techo.org', password: PASSWORD }),
    ).resolves.toMatchObject({ user: { role: 'manager' } });
  });

  it('Enlace vencido o ya usado: no define la contraseña', async () => {
    const expired = await managerLink('uno@techo.org');
    h.clock.advance(72 * HOUR);
    await expect(
      h.setInitialPassword.execute({ token: expired, password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidOrExpiredLinkError);

    const used = await managerLink('dos@techo.org');
    await h.setInitialPassword.execute({ token: used, password: PASSWORD });
    await expect(
      h.setInitialPassword.execute({ token: used, password: NEW_PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidOrExpiredLinkError);
    await expect(
      h.login.execute({ email: 'dos@techo.org', password: NEW_PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('un enlace de recuperación no sirve para la primera contraseña', async () => {
    await registerVolunteer(h, 'ana@correo.com');
    await h.requestPasswordReset.execute({ email: 'ana@correo.com' });
    const resetToken = h.mailer.lastTo('ana@correo.com')!.token;

    await expect(
      h.setInitialPassword.execute({
        token: resetToken,
        password: NEW_PASSWORD,
      }),
    ).rejects.toBeInstanceOf(InvalidOrExpiredLinkError);
  });

  it('aplica la política de contraseña', async () => {
    const token = await managerLink();

    await expect(
      h.setInitialPassword.execute({ token, password: 'corta' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('Recuperación de contraseña', () => {
  it('Solicitud de recuperación: misma respuesta exista o no la cuenta, y envía el enlace solo si existe', async () => {
    await registerVolunteer(h, 'ana@correo.com');

    await expect(
      h.requestPasswordReset.execute({ email: 'Ana@Correo.com' }),
    ).resolves.toBeUndefined();
    await expect(
      h.requestPasswordReset.execute({ email: 'nadie@correo.com' }),
    ).resolves.toBeUndefined();

    expect(h.mailer.sent).toEqual([
      {
        type: 'password_reset',
        to: 'ana@correo.com',
        token: expect.any(String),
      },
    ]);
  });

  it('Nueva contraseña con enlace vigente: cambia la contraseña y revoca todas las sesiones', async () => {
    await registerVolunteer(h, 'ana@correo.com');
    const session = await h.login.execute({
      email: 'ana@correo.com',
      password: PASSWORD,
    });
    await h.requestPasswordReset.execute({ email: 'ana@correo.com' });
    const token = h.mailer.lastTo('ana@correo.com')!.token;

    await h.resetPassword.execute({ token, password: NEW_PASSWORD });

    await expect(
      h.refreshSession.execute({ refreshToken: session.refreshToken }),
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
    await expect(
      h.login.execute({ email: 'ana@correo.com', password: NEW_PASSWORD }),
    ).resolves.toBeTruthy();
  });

  it('Enlace de recuperación vencido o ya usado: no cambia la contraseña', async () => {
    await registerVolunteer(h, 'ana@correo.com');
    await h.requestPasswordReset.execute({ email: 'ana@correo.com' });
    const token = h.mailer.lastTo('ana@correo.com')!.token;

    h.clock.advance(30 * 60 * 1000);
    await expect(
      h.resetPassword.execute({ token, password: NEW_PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidOrExpiredLinkError);
    await expect(
      h.login.execute({ email: 'ana@correo.com', password: PASSWORD }),
    ).resolves.toBeTruthy();
  });

  it('solo el enlace más reciente sirve', async () => {
    await registerVolunteer(h, 'ana@correo.com');
    await h.requestPasswordReset.execute({ email: 'ana@correo.com' });
    const first = h.mailer.lastTo('ana@correo.com')!.token;
    await h.requestPasswordReset.execute({ email: 'ana@correo.com' });

    await expect(
      h.resetPassword.execute({ token: first, password: NEW_PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidOrExpiredLinkError);
  });

  it('Cuenta que aún no definió su contraseña: la recuperación le permite definirla', async () => {
    await managerLink('gestor@techo.org');
    h.clock.advance(73 * HOUR);

    await h.requestPasswordReset.execute({ email: 'gestor@techo.org' });
    const token = h.mailer.lastTo('gestor@techo.org')!.token;
    await h.resetPassword.execute({ token, password: PASSWORD });

    await expect(
      h.login.execute({ email: 'gestor@techo.org', password: PASSWORD }),
    ).resolves.toMatchObject({ user: { role: 'manager' } });
  });

  it('no envía el enlace a una cuenta desactivada', async () => {
    await registerVolunteer(h, 'ana@correo.com');
    const [user] = h.users.rows.values();
    await h.changeUserStatus.execute({ id: user.id, isActive: false });

    await h.requestPasswordReset.execute({ email: 'ana@correo.com' });

    expect(h.mailer.sent).toEqual([]);
  });
});
