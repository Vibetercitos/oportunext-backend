import { NotFoundError } from '../../../../shared/domain/application-error.js';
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

const page = { page: 1, pageSize: 20 };
const ADMIN = { email: 'admin@oportunext.pe', password: 'Admin-contrasena1!' };

describe('Gestión de cuentas por el administrador', () => {
  it('Listar cuentas: voluntarios y gestores con rol y estado, sin administradores', async () => {
    await h.seedFirstAdmin.execute(ADMIN);
    await registerVolunteer(h, 'ana@correo.com');
    await createManager(h, 'gestor@techo.org');

    const result = await h.listUsers.execute(page);

    expect(result.total).toBe(2);
    expect(
      result.items
        .map((u) => [u.email, u.role, u.isActive])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    ).toEqual([
      ['ana@correo.com', 'volunteer', true],
      ['gestor@techo.org', 'manager', true],
    ]);
    expect(
      result.items.find((u) => u.role === 'manager')?.organization?.name,
    ).toBe('Techo Perú');
  });

  it('pagina y filtra por rol', async () => {
    for (const n of [1, 2, 3]) await registerVolunteer(h, `v${n}@correo.com`);
    await createManager(h, 'gestor@techo.org');

    const volunteers = await h.listUsers.execute({
      page: 2,
      pageSize: 2,
      role: 'volunteer',
    });

    expect(volunteers).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(volunteers.items).toHaveLength(1);
  });

  it('Desactivar una cuenta: no puede renovar ni volver a iniciar sesión', async () => {
    await registerVolunteer(h, 'ana@correo.com');
    const session = await h.login.execute({
      email: 'ana@correo.com',
      password: PASSWORD,
    });

    const result = await h.changeUserStatus.execute({
      id: session.user.id,
      isActive: false,
    });

    expect(result).toEqual({ id: session.user.id, isActive: false });
    expect(h.audit.events.at(-1)).toMatchObject({
      action: 'user.deactivated', resourceType: 'user', resourceId: session.user.id,
      actorId: null, actorRole: 'admin', outcome: 'allowed',
    });
    await expect(
      h.refreshSession.execute({ refreshToken: session.refreshToken }),
    ).rejects.toBeInstanceOf(InvalidRefreshTokenError);
    await expect(
      h.login.execute({ email: 'ana@correo.com', password: PASSWORD }),
    ).rejects.toBeInstanceOf(InvalidCredentialsError);
  });

  it('Reactivar una cuenta: puede volver a iniciar sesión', async () => {
    await registerVolunteer(h, 'ana@correo.com');
    const [user] = h.users.rows.values();
    await h.changeUserStatus.execute({ id: user.id, isActive: false });

    await h.changeUserStatus.execute({ id: user.id, isActive: true });
    expect(h.audit.events.at(-1)?.action).toBe('user.activated');

    await expect(
      h.login.execute({ email: 'ana@correo.com', password: PASSWORD }),
    ).resolves.toBeTruthy();
  });

  it('Cuenta inexistente o de administrador: NOT_FOUND', async () => {
    await h.seedFirstAdmin.execute(ADMIN);
    const admin = [...h.users.rows.values()].find((u) => u.isAdmin)!;

    await expect(
      h.changeUserStatus.execute({ id: admin.id, isActive: false }),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      h.changeUserStatus.execute({ id: crypto.randomUUID(), isActive: false }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('Primer administrador', () => {
  it('Despliegue inicial: crea la cuenta del administrador', async () => {
    await expect(h.seedFirstAdmin.execute(ADMIN)).resolves.toEqual({
      created: true,
    });

    await expect(h.login.execute(ADMIN)).resolves.toMatchObject({
      user: { role: 'admin', email: ADMIN.email },
    });
  });

  it('Semilla repetida: no crea otra cuenta ni modifica la existente', async () => {
    await h.seedFirstAdmin.execute(ADMIN);

    await expect(
      h.seedFirstAdmin.execute({
        email: 'otro@oportunext.pe',
        password: 'otra-contrasena',
      }),
    ).resolves.toEqual({ created: false });

    expect(h.users.rows.size).toBe(1);
    await expect(h.login.execute(ADMIN)).resolves.toBeTruthy();
  });

  it('rechaza un correo ya usado por otra cuenta', async () => {
    await registerVolunteer(h, ADMIN.email);

    await expect(h.seedFirstAdmin.execute(ADMIN)).rejects.toBeInstanceOf(
      EmailAlreadyRegisteredError,
    );
  });
});
