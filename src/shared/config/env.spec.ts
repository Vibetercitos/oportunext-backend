import { validateEnv } from './env.js';

const validEnv = {
  JWT_SECRET: 'a'.repeat(32),
  CONSENT_VERSION: '2026-10',
  FRONTEND_URL: 'http://localhost:5173',
  CORS_ORIGIN: 'http://localhost:5173',
  SMTP_HOST: 'localhost',
  MAIL_FROM: 'OportuNext <no-reply@oportunext.test>',
};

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
});
