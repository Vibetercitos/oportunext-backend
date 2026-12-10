import { z } from 'zod';

const booleanString = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const positiveInt = (fallback: number) =>
  z.coerce.number().int().positive().default(fallback);

const optionalNonEmpty = z
  .string()
  .optional()
  .transform((value) => (value && value.trim().length > 0 ? value : undefined));

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: positiveInt(3000),

    DB_HOST: z.string().min(1).default('localhost'),
    DB_PORT: positiveInt(5432),
    DB_USERNAME: z.string().min(1).default('oportunext'),
    DB_PASSWORD: z.string().min(1).default('oportunext'),
    DB_NAME: z.string().min(1).default('oportunext'),
    DB_MIGRATIONS_RUN: booleanString,

    JWT_SECRET: z
      .string()
      .min(32, 'JWT_SECRET must have at least 32 characters'),
    /** bcrypt cost factor; 12 in production, lower only in tests. */
    BCRYPT_COST: z.coerce.number().int().min(4).max(15).default(12),
    CONSENT_VERSION: z.string().min(1),
    FRONTEND_URL: z.url(),
    /** Comma-separated list of origins allowed by CORS. */
    CORS_ORIGIN: z.string().min(1),
    /** Set to true behind a reverse proxy (Railway) so req.ip is the client. */
    TRUST_PROXY: booleanString,
    ONBOARDING_WELCOME_FROM: z.preprocess(
      (value) => value === '' ? undefined : value,
      z.iso.datetime().optional(),
    ),

    /**
     * smtp (default; Mailpit in development), brevo or resend (HTTP APIs).
     * Railway blocks outbound SMTP below the Pro plan, so deployments use an
     * HTTP API: resend with the oxtunity.com domain verified.
     */
    MAIL_TRANSPORT: z.enum(['smtp', 'brevo', 'resend']).default('smtp'),
    /** Required with MAIL_TRANSPORT=brevo; MAIL_FROM must be a verified sender. */
    BREVO_API_KEY: optionalNonEmpty,
    /** Required with MAIL_TRANSPORT=resend; MAIL_FROM must use a verified domain. */
    RESEND_API_KEY: optionalNonEmpty,
    /** Optional reply address (Resend), e.g. a monitored contact mailbox. */
    MAIL_REPLY_TO: optionalNonEmpty,
    /** Required with MAIL_TRANSPORT=smtp. */
    SMTP_HOST: optionalNonEmpty,
    SMTP_PORT: positiveInt(1025),
    SMTP_SECURE: booleanString,
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    MAIL_FROM: z.string().min(1),
    REDIS_URL: optionalNonEmpty,

    THROTTLE_LOGIN_LIMIT: positiveInt(5),
    THROTTLE_LOGIN_TTL_SECONDS: positiveInt(60),
    THROTTLE_LOGIN_IP_LIMIT: positiveInt(20),
    THROTTLE_GENERAL_LIMIT: positiveInt(120),
    THROTTLE_REGISTER_LIMIT: positiveInt(5),
    THROTTLE_REFRESH_LIMIT: positiveInt(30),
    THROTTLE_FORGOT_PASSWORD_LIMIT: positiveInt(3),
    THROTTLE_FORGOT_PASSWORD_TTL_SECONDS: positiveInt(900),
    THROTTLE_PASSWORD_LINK_LIMIT: positiveInt(10),
    THROTTLE_PASSWORD_LINK_TTL_SECONDS: positiveInt(60),
    THROTTLE_GEOCODE_LIMIT: positiveInt(10),
    THROTTLE_GEOCODE_TTL_SECONDS: positiveInt(60),

    /**
     * Profile and organization files. Unset: cloudinary in production, memory
     * elsewhere. memory in production is rejected: its upload URLs are fake.
     */
    PROFILE_STORAGE_DRIVER: z.enum(['memory', 's3', 'cloudinary']).optional(),
    AWS_REGION: optionalNonEmpty,
    AWS_ACCESS_KEY_ID: optionalNonEmpty,
    AWS_SECRET_ACCESS_KEY: optionalNonEmpty,
    AWS_S3_PROFILE_BUCKET: optionalNonEmpty,

    /** Nominatim (OpenStreetMap) or nothing: managers then place the marker by hand. */
    GEOCODING_PROVIDER: z.enum(['nominatim', 'disabled']).default('disabled'),
    /** Required by the Nominatim usage policy: application name and contact. */
    GEOCODING_USER_AGENT: optionalNonEmpty,
    GEOCODING_BASE_URL: z.url().default('https://nominatim.openstreetmap.org'),

    /**
     * Semantic search: `transformers` loads multilingual-e5-small in the API
     * (~450 MB of RAM); `disabled` searches by words alone.
     */
    EMBEDDINGS_PROVIDER: z.enum(['transformers', 'disabled']).default('disabled'),
    /** Where the model is cached; the Docker image bakes it in /app/models. */
    EMBEDDINGS_CACHE_DIR: optionalNonEmpty,
    /** False in the Docker image, which bakes the model in: never download it at runtime. */
    EMBEDDINGS_ALLOW_REMOTE: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),
    /** Minutes between runs of the job that computes the vectors. */
    EMBEDDINGS_REFRESH_MINUTES: positiveInt(10),
    /** Academic-field classifier job (add-clasificacion-areas); off in the e2e tests. */
    FIELD_CLASSIFICATION_ENABLED: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),
    /** Minutes between runs of the job that classifies the academic fields. */
    FIELD_CLASSIFICATION_INTERVAL_MINUTES: positiveInt(60),

    /** Images and CVs on Cloudinary (ADR-017); without them uploads answer 503. */
    CLOUDINARY_CLOUD_NAME: optionalNonEmpty,
    CLOUDINARY_API_KEY: optionalNonEmpty,
    CLOUDINARY_API_SECRET: optionalNonEmpty,

    /** First admin, seeded on boot if set and none exists yet (see main.ts). */
    ADMIN_EMAIL: optionalNonEmpty,
    ADMIN_PASSWORD: optionalNonEmpty,
  })
  .refine(
    (env) =>
      env.GEOCODING_PROVIDER !== 'nominatim' || !!env.GEOCODING_USER_AGENT,
    {
      path: ['GEOCODING_USER_AGENT'],
      message: 'Required when GEOCODING_PROVIDER is nominatim',
    },
  )
  .refine((env) => env.MAIL_TRANSPORT !== 'smtp' || !!env.SMTP_HOST, {
    path: ['SMTP_HOST'],
    message: 'Required when MAIL_TRANSPORT is smtp',
  })
  .refine((env) => env.MAIL_TRANSPORT !== 'brevo' || !!env.BREVO_API_KEY, {
    path: ['BREVO_API_KEY'],
    message: 'Required when MAIL_TRANSPORT is brevo',
  })
  .refine((env) => env.MAIL_TRANSPORT !== 'resend' || !!env.RESEND_API_KEY, {
    path: ['RESEND_API_KEY'],
    message: 'Required when MAIL_TRANSPORT is resend',
  })
  .refine(
    (env) =>
      env.NODE_ENV !== 'production' || env.PROFILE_STORAGE_DRIVER !== 'memory',
    {
      path: ['PROFILE_STORAGE_DRIVER'],
      message: 'memory storage is not allowed in production',
    },
  )
  .refine((env) => env.NODE_ENV !== 'production' || !!env.REDIS_URL, {
    path: ['REDIS_URL'],
    message: 'Required for shared production rate limits',
  })
  .transform((env) => ({
    ...env,
    PROFILE_STORAGE_DRIVER:
      env.PROFILE_STORAGE_DRIVER ??
      (env.NODE_ENV === 'production' ? 'cloudinary' : 'memory'),
  }));

export type Env = z.infer<typeof envSchema>;

/** Used by ConfigModule: the app does not start with an invalid environment. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment variables: ${details}`);
  }
  return result.data;
}
