import dataSource from '../../../../../database/data-source.js';
import { ApplicationError } from '../../../../../shared/domain/application-error.js';
import { SystemClock } from '../../../../../shared/infrastructure/system-clock.js';
import { SeedFirstAdmin } from '../../../application/use-cases/seed-first-admin.use-case.js';
import { TypeOrmUserRepository } from '../../out/persistence/typeorm-user.repository.js';
import { BcryptPasswordHasher } from '../../out/security/bcrypt-password-hasher.js';

/**
 * `npm run seed:admin`: inbound adapter that runs after the migrations in each
 * deploy. Creates the first admin from ADMIN_EMAIL and ADMIN_PASSWORD (and,
 * optionally, ADMIN_FIRST_NAME and ADMIN_LAST_NAME); if an
 * admin already exists it changes nothing. It wires the use case by hand, so
 * it does not need the rest of the application's configuration.
 */
async function main(): Promise<number> {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.error('ADMIN_EMAIL and ADMIN_PASSWORD are required.');
    return 1;
  }

  await dataSource.initialize();
  try {
    const seed = new SeedFirstAdmin(
      new TypeOrmUserRepository(dataSource),
      new BcryptPasswordHasher(Number(process.env.BCRYPT_COST ?? 12)),
      new SystemClock(),
    );
    const { created } = await seed.execute({
      email,
      password,
      firstName: process.env.ADMIN_FIRST_NAME || undefined,
      lastName: process.env.ADMIN_LAST_NAME || undefined,
    });
    console.log(
      created
        ? 'First admin created.'
        : 'An admin already exists; nothing changed.',
    );
    return 0;
  } catch (error) {
    if (error instanceof ApplicationError) {
      console.error(`${error.code}: ${error.message}`, error.fields ?? '');
      return 1;
    }
    throw error;
  } finally {
    await dataSource.destroy();
  }
}

process.exitCode = await main();
