import {
  NotFoundError,
  ValidationError,
} from '../../../../shared/domain/application-error.js';
import {
  EmailAlreadyRegisteredError,
  InvalidCredentialsError,
  InvalidRefreshTokenError,
} from '../../domain/errors.js';
import {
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

describe('Alta de una organización piloto con su gestor', () => {
  it('Alta exitosa: organización activa, gestor sin contraseña y enlace enviado', async () => {
    const created = await h.createOrganization.execute({
      name: ' Techo Perú ',
      managerEmail: 'Gestor@Techo.org',
      managerFirstName: 'Gestor',
      managerLastName: 'Pérez',
    });

    expect(created).toEqual({
      id: expect.any(String),
      name: 'Techo Perú',
      isActive: true,
      managers: [{ id: expect.any(String), email: 'gestor@techo.org', displayName: 'Gestor Pérez' }],
    });
    const manager = await h.users.findById(created.managers[0].id);
    expect(manager?.toProps()).toMatchObject({
      firstName: 'Gestor',
      lastName: 'Pérez',
      role: 'manager',
      passwordHash: null,
      organizationId: created.id,
    });
    expect(h.mailer.sent).toEqual([
      {
        type: 'set_password',
        to: 'gestor@techo.org',
        token: expect.any(String),
      },
    ]);
  });

  it('Correo del gestor ya registrado: no crea la organización ni la cuenta', async () => {
    await registerVolunteer(h, 'gestor@techo.org');

    await expect(
      h.createOrganization.execute({
        name: 'Techo Perú',
        managerEmail: 'gestor@techo.org',
        managerFirstName: 'Gestor',
        managerLastName: 'Pérez',
      }),
    ).rejects.toBeInstanceOf(EmailAlreadyRegisteredError);

    expect(h.organizations.rows.size).toBe(0);
    expect(h.mailer.sent).toEqual([]);
  });

  it('si el correo falla, la organización queda creada', async () => {
    h.mailer.failing = true;

    await expect(
      h.createOrganization.execute({
        name: 'Techo Perú',
        managerEmail: 'gestor@techo.org',
        managerFirstName: 'Gestor',
        managerLastName: 'Pérez',
      }),
    ).resolves.toMatchObject({ name: 'Techo Perú' });
    expect(h.organizations.rows.size).toBe(1);
  });

  it('rechaza un nombre vacío', async () => {
    await expect(
      h.createOrganization.execute({
        name: '   ',
        managerEmail: 'gestor@techo.org',
        managerFirstName: 'Gestor',
        managerLastName: 'Pérez',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe('Listado de organizaciones', () => {
  it('Listar organizaciones: con su estado, sus gestores y el total', async () => {
    const created = await createManager(h, 'gestor@techo.org');

    const result = await h.listOrganizations.execute({ page: 1, pageSize: 20 });

    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({
      id: created.id,
      name: 'Techo Perú',
      isActive: true,
      managers: [{ email: 'gestor@techo.org' }],
    });
  });
});

describe('Activación y desactivación de una organización', () => {
  it('Desactivar una organización con un gestor conectado: no puede renovar ni iniciar sesión', async () => {
    const organization = await createManager(h, 'gestor@techo.org');
    const session = await h.login.execute({
      email: 'gestor@techo.org',
      password: PASSWORD,
    });

    const result = await h.changeOrganizationStatus.execute({
      id: organization.id,
      isActive: false,
    });

    expect(result).toEqual({ id: organization.id, isActive: false });
    expect(h.audit.events.at(-1)).toMatchObject({
      action: 'organization.deactivated', resourceType: 'organization',
      resourceId: organization.id, outcome: 'allowed',
    });
    expect(h.refreshTokens.activeFor(session.user.id)).toEqual([]);
    await expect(
      h.refreshSession.execute({ refreshToken: session.refreshToken }),
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
    await expect(
      h.login.execute({ email: 'gestor@techo.org', password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('Reactivar una organización: sus gestores pueden volver a iniciar sesión', async () => {
    const organization = await createManager(h, 'gestor@techo.org');
    await h.changeOrganizationStatus.execute({
      id: organization.id,
      isActive: false,
    });

    await h.changeOrganizationStatus.execute({
      id: organization.id,
      isActive: true,
    });
    expect(h.audit.events.at(-1)?.action).toBe('organization.activated');

    await expect(
      h.login.execute({ email: 'gestor@techo.org', password: PASSWORD }),
    ).resolves.toBeTruthy();
  });

  it('Organización inexistente: NOT_FOUND', async () => {
    await expect(
      h.changeOrganizationStatus.execute({
        id: crypto.randomUUID(),
        isActive: false,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
