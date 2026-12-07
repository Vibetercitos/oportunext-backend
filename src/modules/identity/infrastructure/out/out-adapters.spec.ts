import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { buildAccountLink } from './mail/account-links.js';
import { BcryptPasswordHasher } from './security/bcrypt-password-hasher.js';
import { JwtTokenService } from './security/jwt-token.service.js';

const SECRET = 's'.repeat(40);

describe('BcryptPasswordHasher', () => {
  const hasher = new BcryptPasswordHasher(4);

  it('hash y verificación son consistentes', async () => {
    const hash = await hasher.hash('Contrasena-segura1!');

    expect(hash).toMatch(/^v2:\$2[aby]\$04\$/);
    expect(await hasher.verify('Contrasena-segura1!', hash)).toBe(true);
    expect(await hasher.verify('otra-contrasena', hash)).toBe(false);
  });

  it('sin hash compara contra uno ficticio y devuelve false', async () => {
    expect(await hasher.verify('Contrasena-segura1!', null)).toBe(false);
  });

  it('admite contraseñas Unicode largas y conserva el acceso con hashes anteriores', async () => {
    const unicodePassword = 'Áa1!' + '👍'.repeat(60);
    const currentHash = await hasher.hash(unicodePassword);
    expect(await hasher.verify(unicodePassword, currentHash)).toBe(true);
    expect(await hasher.verify(`${unicodePassword}x`, currentHash)).toBe(false);

    const oldHash = await bcrypt.hash('contrasena-segura', 4);
    expect(await hasher.verify('contrasena-segura', oldHash)).toBe(true);
  });
});

describe('JwtTokenService', () => {
  const jwt = new JwtService({
    secret: SECRET,
    signOptions: { algorithm: 'HS256', expiresIn: 900 },
  });
  const tokens = new JwtTokenService(jwt);
  const verify = (token: string) =>
    jwt.verify<Record<string, unknown>>(token, { algorithms: ['HS256'] });

  it('emite un token de 15 minutos con sub, role y orgId, sin datos personales', () => {
    const payload = verify(
      tokens.issueAccessToken({ userId: 'u1', role: 'manager', orgId: 'o1' }),
    );

    expect(payload).toMatchObject({ sub: 'u1', role: 'manager', orgId: 'o1' });
    expect(Number(payload.exp) - Number(payload.iat)).toBe(900);
    expect(Object.keys(payload).sort()).toEqual([
      'exp',
      'iat',
      'orgId',
      'role',
      'sub',
    ]);
  });

  it('no incluye orgId si el usuario no tiene organización', () => {
    const payload = verify(
      tokens.issueAccessToken({ userId: 'u1', role: 'volunteer', orgId: null }),
    );
    expect(payload).not.toHaveProperty('orgId');
  });

  it('rechaza un token expirado, con firma inválida o con otro algoritmo', () => {
    const expired = jwt.sign(
      { sub: 'u1', role: 'volunteer' },
      { expiresIn: -1 },
    );
    const forged = new JwtService({ secret: 'x'.repeat(40) }).sign({
      sub: 'u1',
    });
    const otherAlgorithm = jwt.sign({ sub: 'u1' }, { algorithm: 'HS512' });

    expect(() => verify(expired)).toThrow(/expired/);
    expect(() => verify(forged)).toThrow(/signature/);
    expect(() => verify(otherAlgorithm)).toThrow(/algorithm/);
  });

  it('genera tokens opacos aleatorios y guarda solo su SHA-256', () => {
    const first = tokens.generateOpaqueToken();
    const second = tokens.generateOpaqueToken();

    expect(first.value).not.toBe(second.value);
    expect(first.value).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(first.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(tokens.hashOpaqueToken(first.value)).toBe(first.hash);
  });
});

describe('buildAccountLink', () => {
  it('arma el enlace correcto según el tipo, con el token en el fragmento', () => {
    expect(
      buildAccountLink('https://oportunext.pe', 'set-password', 'abc'),
    ).toBe('https://oportunext.pe/set-password#token=abc');
    expect(
      buildAccountLink('https://oportunext.pe/', 'reset-password', 'abc'),
    ).toBe('https://oportunext.pe/reset-password#token=abc');
  });

  it('respeta una ruta base del frontend', () => {
    expect(
      buildAccountLink('https://ejemplo.pe/app', 'reset-password', 'a-b_c'),
    ).toBe('https://ejemplo.pe/app/reset-password#token=a-b_c');
  });
});
