import { execSync } from 'node:child_process';

/**
 * Applies pending migrations before the e2e run, with the same command used
 * in deploy. It runs outside Vitest because TypeORM imports migration files
 * natively.
 */
export default function setup(): void {
  execSync('npm run migration:run', { stdio: 'inherit' });
}
