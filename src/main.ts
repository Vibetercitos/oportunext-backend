import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import { ApplicationError } from './shared/domain/application-error.js';
import { SeedFirstAdmin } from './modules/identity/application/use-cases/seed-first-admin.use-case.js';
import type { Env } from './shared/config/env.js';

/**
 * Creates the first admin on boot if ADMIN_EMAIL/ADMIN_PASSWORD are set and
 * none exists yet; idempotent (SeedFirstAdmin checks existsAdmin() first), so
 * it is safe to run on every deploy. Runs in-process instead of a separate
 * CI step because Postgres lives on Railway's private network, unreachable
 * from outside it (including GitHub Actions runners and `railway ssh`, which
 * also needs an SSH key/host trust a CI runner does not have).
 */
async function seedFirstAdminIfConfigured(
  app: NestExpressApplication,
): Promise<void> {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  const email = config.get('ADMIN_EMAIL', { infer: true });
  const password = config.get('ADMIN_PASSWORD', { infer: true });
  if (!email || !password) return;

  try {
    const { created } = await app
      .get(SeedFirstAdmin)
      .execute({ email, password });
    if (created) console.log('First admin created.');
  } catch (error) {
    if (error instanceof ApplicationError) {
      console.error(`Could not seed the first admin: ${error.code}`);
      return;
    }
    throw error;
  }
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configureApp(app);
  await seedFirstAdminIfConfigured(app);
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
