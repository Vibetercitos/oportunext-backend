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
          message: 'La contraseña debe tener al menos 10 caracteres.',
        },
      ]);
    }
  });

  it('limita la longitud por caracteres, incluso con tildes o emojis', () => {
    const accented = 'Áa1!' + 'á'.repeat(60);
    expect(() => assertPasswordPolicy(accented)).not.toThrow();
    expect(() => assertPasswordPolicy(`${accented}á`)).toThrow(ValidationError);
    try {
      assertPasswordPolicy(`${accented}á`);
    } catch (error) {
      expect((error as ValidationError).fields?.[0].message).toMatch(
        /64 caracteres/,
      );
    }
    expect(() => assertPasswordPolicy('Aa1!' + '👍'.repeat(60))).not.toThrow();
  });

  it('cuenta un emoji como un solo carácter', () => {
    expect(() => assertPasswordPolicy('👍'.repeat(9))).toThrow(ValidationError);
  });

  it('exige mayúscula, minúscula, número y símbolo', () => {
    const messageFor = (password: string) => {
      try { assertPasswordPolicy(password); } catch (error) {
        return (error as ValidationError).fields?.[0].message;
      }
    };
    expect(messageFor('abcdefghij1!')).toMatch(/mayúscula/);
    expect(messageFor('ABCDEFGHIJ1!')).toMatch(/minúscula/);
    expect(messageFor('Abcdefghij!')).toMatch(/número/);
    expect(messageFor('Abcdefghij1')).toMatch(/símbolo/);
    expect(() => assertPasswordPolicy('Ábcdefghi1!')).not.toThrow();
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

  describe('updateProfile', () => {
    function organization() {
      return Organization.create({
        id: 'o1',
        name: 'Techo Perú',
        now: at('2026-10-12T10:00:00Z'),
      });
    }

    it('acepta todos los campos vacíos: el perfil es opcional', () => {
      const org = organization();
      org.updateProfile({});
      expect(org.toProps()).toMatchObject({
        description: null,
        causes: [],
        department: null,
        province: null,
        district: null,
        socialLinks: [],
      });
    });

    it('normaliza espacios y descarta enlaces sociales duplicados', () => {
      const org = organization();
      org.updateProfile({
        description: '  Brindamos apoyo  comunitario  ',
        causes: ['education', ' animales ', 'education'],
        department: ' Lima ',
        province: ' Lima ',
        district: ' Miraflores ',
        socialLinks: [' https://x.com/techo ', 'https://x.com/techo', ' '],
      });
      expect(org.toProps()).toMatchObject({
        description: 'Brindamos apoyo comunitario',
        causes: ['education', 'animals'],
        department: 'Lima',
        province: 'Lima',
        district: 'Miraflores',
        socialLinks: ['https://x.com/techo'],
      });
    });

    it('rechaza una causa fuera del catálogo y más de 3 causas', () => {
      const org = organization();
      expect(() => org.updateProfile({ causes: ['deporte'] })).toThrow(ValidationError);
      expect(() => org.updateProfile({ causes: ['education', 'health', 'culture', 'food'] })).toThrow(
        ValidationError,
      );
    });

    it('acepta el rubro con el formato anterior (un valor, también en español)', () => {
      const org = organization();
      org.updateProfile({ category: 'Medio ambiente' });
      expect(org.toProps().causes).toEqual(['environment']);
      expect(() => org.updateProfile({ category: 'rubro libre' })).toThrow(ValidationError);
    });

    it('rechaza más de 10 enlaces sociales', () => {
      const org = organization();
      expect(() =>
        org.updateProfile({
          socialLinks: Array.from({ length: 11 }, (_, i) => `https://x.com/${i}`),
        }),
      ).toThrow(ValidationError);
    });
  });

  describe('logo y galería', () => {
    function organization() {
      return Organization.create({
        id: 'o1',
        name: 'Techo Perú',
        now: at('2026-10-12T10:00:00Z'),
      });
    }

    it('setLogoKey reemplaza el logo anterior', () => {
      const org = organization();
      org.setLogoKey('organizations/o1/logo/a.webp');
      org.setLogoKey('organizations/o1/logo/b.webp');
      expect(org.toProps().logoKey).toBe('organizations/o1/logo/b.webp');
    });

    it('addGalleryKey acumula imágenes hasta el máximo de 12', () => {
      const org = organization();
      for (let i = 0; i < 12; i++) {
        org.addGalleryKey(`organizations/o1/gallery/${i}.webp`);
      }
      expect(org.toProps().galleryKeys).toHaveLength(12);
      expect(() =>
        org.addGalleryKey('organizations/o1/gallery/13.webp'),
      ).toThrow(ValidationError);
    });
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
