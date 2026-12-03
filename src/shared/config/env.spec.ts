import { validateEnv } from './env.js';

const validEnv = {
  JWT_SECRET: 'a'.repeat(32),
  CONSENT_VERSION: '2026-10',
  FRONTEND_URL: 'http://localhost:5173',
  CORS_ORIGIN: 'http://localhost:5173',
  SMTP_HOST: 'localhost',
  MAIL_FROM: 'OportuNext <no-reply@oportunext.test>',
};
const productionEnv = { ...validEnv, NODE_ENV: 'production', REDIS_URL: 'redis://localhost:6379' };

describe('validateEnv', () => {
  it('applies defaults to a valid environment', () => {
    const env = validateEnv(validEnv);

    expect(env.PORT).toBe(3000);
    expect(env.TRUST_PROXY).toBe(false);
    expect(env.THROTTLE_LOGIN_LIMIT).toBe(5);
  });

  it('does not start without JWT_SECRET', () => {
    const { JWT_SECRET: _omitted, ...withoutSecret } = validEnv;

    expect(() => validateEnv(withoutSecret)).toThrow(/JWT_SECRET/);
  });

  it('rejects a JWT_SECRET shorter than 32 characters', () => {
    expect(() => validateEnv({ ...validEnv, JWT_SECRET: 'short' })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('sin driver de archivos usa memory fuera de producción y cloudinary en producción', () => {
    expect(validateEnv(validEnv).PROFILE_STORAGE_DRIVER).toBe('memory');
    expect(
      validateEnv(productionEnv)
        .PROFILE_STORAGE_DRIVER,
    ).toBe('cloudinary');
    expect(
      validateEnv({
        ...productionEnv,
        PROFILE_STORAGE_DRIVER: 's3',
      }).PROFILE_STORAGE_DRIVER,
    ).toBe('s3');
  });

  it('no arranca en producción con el almacenamiento en memoria', () => {
    expect(() =>
      validateEnv({
        ...productionEnv,
        PROFILE_STORAGE_DRIVER: 'memory',
      }),
    ).toThrow(/PROFILE_STORAGE_DRIVER/);
  });

  it('exige Redis en producción para compartir los contadores', () => {
    expect(() => validateEnv({ ...validEnv, NODE_ENV: 'production' })).toThrow(/REDIS_URL/);
  });

  it('el correo va por SMTP por defecto y exige SMTP_HOST', () => {
    expect(validateEnv(validEnv).MAIL_TRANSPORT).toBe('smtp');
    const { SMTP_HOST: _omitted, ...withoutHost } = validEnv;
    expect(() => validateEnv(withoutHost)).toThrow(/SMTP_HOST/);
  });

  it('con Brevo exige BREVO_API_KEY y ya no exige SMTP_HOST', () => {
    const { SMTP_HOST: _omitted, ...withoutHost } = validEnv;
    expect(() =>
      validateEnv({ ...withoutHost, MAIL_TRANSPORT: 'brevo' }),
    ).toThrow(/BREVO_API_KEY/);
    expect(
      validateEnv({
        ...withoutHost,
        MAIL_TRANSPORT: 'brevo',
        BREVO_API_KEY: 'xkeysib-test',
      }).MAIL_TRANSPORT,
    ).toBe('brevo');
  });

  it('con Resend exige RESEND_API_KEY y ya no exige SMTP_HOST', () => {
    const { SMTP_HOST: _omitted, ...withoutHost } = validEnv;
    expect(() =>
      validateEnv({ ...withoutHost, MAIL_TRANSPORT: 'resend' }),
    ).toThrow(/RESEND_API_KEY/);
    const env = validateEnv({
      ...withoutHost,
      MAIL_TRANSPORT: 'resend',
      RESEND_API_KEY: 're_test',
      MAIL_REPLY_TO: 'contacto@oxtunity.com',
    });
    expect(env.MAIL_TRANSPORT).toBe('resend');
    expect(env.MAIL_REPLY_TO).toBe('contacto@oxtunity.com');
  });

  it('exige GEOCODING_USER_AGENT cuando Nominatim está activo', () => {
    expect(validateEnv(validEnv).GEOCODING_PROVIDER).toBe('disabled');
    expect(() =>
      validateEnv({ ...validEnv, GEOCODING_PROVIDER: 'nominatim' }),
    ).toThrow(/GEOCODING_USER_AGENT/);
    expect(
      validateEnv({
        ...validEnv,
        GEOCODING_PROVIDER: 'nominatim',
        GEOCODING_USER_AGENT: 'OportuNext/1.0 (contacto@oportunext.pe)',
      }).GEOCODING_PROVIDER,
    ).toBe('nominatim');
  });
});
