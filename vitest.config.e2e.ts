import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // All e2e files share one database: run them one at a time.
    fileParallelism: false,
    globalSetup: ['./test/support/global-setup.ts'],
    // Database settings come from the environment (CI or .env); these are the
    // values the app needs besides the database.
    env: {
      NODE_ENV: 'test',
      // The e2e tests run the classifier job by hand, never on bootstrap.
      FIELD_CLASSIFICATION_ENABLED: 'false',
      JWT_SECRET: 'e2e-secret-with-at-least-32-characters',
      // Cost 4 keeps the e2e fast; production uses 12.
      BCRYPT_COST: '4',
      CONSENT_VERSION: '2026-10',
      FRONTEND_URL: 'http://localhost:5173',
      CORS_ORIGIN: 'http://localhost:5173',
      SMTP_HOST: 'localhost',
      MAIL_FROM: 'OportuNext <no-reply@oportunext.test>',
      THROTTLE_LOGIN_LIMIT: '1000',
      THROTTLE_LOGIN_IP_LIMIT: '1000',
      THROTTLE_GENERAL_LIMIT: '100000',
      THROTTLE_REGISTER_LIMIT: '100000',
      THROTTLE_REFRESH_LIMIT: '100000',
      THROTTLE_FORGOT_PASSWORD_LIMIT: '1000',
      THROTTLE_PASSWORD_LINK_LIMIT: '1000',
    },
  },
});
