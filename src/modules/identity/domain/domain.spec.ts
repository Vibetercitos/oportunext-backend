import { ValidationError } from '../../../shared/domain/application-error.js';
import { AccountActionToken } from './account-action-token.js';
import { Email } from './email.js';
import { Organization } from './organization.js';
import { assertPasswordPolicy } from './password-policy.js';
import { RefreshToken } from './refresh-token.js';

const at = (iso: string) => new Date(iso);

describe('Política de contraseña y formato del correo', () => {
  it('Contraseña demasiado corta: la rechaza indicando el campo', () => {
    expect(() => assertPasswordPolicy('123456789')).toThrow(ValidationError);
    try {
      assertPasswordPolicy('123456789');
    } catch (error) {
      expect((error as ValidationError).fields).toEqual([
        {
          field: 'password',
          message: 'Password must have at least 10 characters',
        },
      ]);
    }
  });

  it('Contraseña demasiado larga: cuenta bytes, no caracteres', () => {
    // 40 characters, 80 bytes in UTF-8.
    const accented = 'á'.repeat(40);
    expect(() => assertPasswordPolicy(accented)).toThrow(ValidationError);
    try {
      assertPasswordPolicy(accented);
    } catch (error) {
      expect((error as ValidationError).fields?.[0].message).toMatch(
        /72 bytes/,
      );
    }
    expect(() => assertPasswordPolicy('a'.repeat(72))).not.toThrow();
  });

  it('cuenta un emoji como un solo carácter', () => {
    expect(() => assertPasswordPolicy('👍'.repeat(9))).toThrow(ValidationError);
  });

  it('acepta una contraseña de 10 caracteres', () => {
    expect(() => assertPasswordPolicy('1234567890')).not.toThrow();
  });

  it('Mismo correo con distinta escritura: normaliza mayúsculas y espacios', () => {
    expect(
      Email.create('  Ana@Correo.com ').equals(Email.create('ana@correo.com')),
    ).toBe(true);
  });

  it('rechaza un correo sin formato válido', () => {
    expect(() => Email.create('ana-correo.com')).toThrow(ValidationError);
  });
});

describe('Organization', () => {
  it('se crea activa y con el nombre sin espacios sobrantes', () => {
    const organization = Organization.create({
      id: 'o1',
      name: '  Techo Perú ',
      now: at('2026-10-12T10:00:00Z'),
    });
    expect(organization.name).toBe('Techo Perú');
    expect(organization.isActive).toBe(true);
  });

  it('rechaza un nombre vacío', () => {
    expect(() =>
      Organization.create({ id: 'o1', name: '  ', now: new Date() }),
    ).toThrow(ValidationError);
  });
});

describe('RefreshToken', () => {
  const issuedAt = at('2026-10-12T10:00:00Z');
  const token = (overrides: { replacedAt?: Date; revokedAt?: Date } = {}) =>
    RefreshToken.restore({
      ...RefreshToken.issue({
        id: 't1',
        userId: 'u1',
        familyId: 'f1',
        tokenHash: 'h',
        now: issuedAt,
      }).toProps(),
      replacedAt: overrides.replacedAt ?? null,
      revokedAt: overrides.revokedAt ?? null,
    });

  it('vence a los 7 días', () => {
    expect(token().evaluateUse(at('2026-10-19T09:59:59Z'))).toBe('valid');
    expect(token().evaluateUse(at('2026-10-19T10:00:00Z'))).toBe('invalid');
  });

  it('acepta un token reemplazado dentro del margen de 30 segundos', () => {
    const replaced = token({ replacedAt: at('2026-10-12T11:00:00Z') });
    expect(replaced.evaluateUse(at('2026-10-12T11:00:30Z'))).toBe(
      'reused_within_grace',
    );
  });

  it('detecta el reuso fuera del margen', () => {
    const replaced = token({ replacedAt: at('2026-10-12T11:00:00Z') });
    expect(replaced.evaluateUse(at('2026-10-12T11:00:31Z'))).toBe(
      'reuse_detected',
    );
  });

  it('un token revocado no es válido aunque esté dentro del margen', () => {
    const revoked = token({
      replacedAt: at('2026-10-12T11:00:00Z'),
      revokedAt: at('2026-10-12T11:00:05Z'),
    });
    expect(revoked.evaluateUse(at('2026-10-12T11:00:10Z'))).toBe('invalid');
  });
});

describe('AccountActionToken', () => {
  const now = at('2026-10-12T10:00:00Z');

  it('el enlace de primera contraseña vence a las 72 horas', () => {
    const token = AccountActionToken.issue({
      id: 'a1',
      userId: 'u1',
      type: 'set_password',
      tokenHash: 'h',
      now,
    });
    expect(token.isUsableFor('set_password', at('2026-10-15T09:59:59Z'))).toBe(
      true,
    );
    expect(token.isUsableFor('set_password', at('2026-10-15T10:00:00Z'))).toBe(
      false,
    );
  });

  it('el enlace de recuperación vence a los 30 minutos', () => {
    const token = AccountActionToken.issue({
      id: 'a1',
      userId: 'u1',
      type: 'password_reset',
      tokenHash: 'h',
      now,
    });
    expect(
      token.isUsableFor('password_reset', at('2026-10-12T10:29:59Z')),
    ).toBe(true);
    expect(
      token.isUsableFor('password_reset', at('2026-10-12T10:30:00Z')),
    ).toBe(false);
  });

  it('un enlace solo sirve para su propósito', () => {
    const token = AccountActionToken.issue({
      id: 'a1',
      userId: 'u1',
      type: 'password_reset',
      tokenHash: 'h',
      now,
    });
    expect(token.isUsableFor('set_password', now)).toBe(false);
  });
});
