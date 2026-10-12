import { execSync } from 'node:child_process';

/**
 * Applies pending migrations before the e2e run, with the same command used
 * in deploy. It runs outside Vitest because TypeORM imports migration files
 * natively.
 */
export default function setup(): void {
  execSync(
    'node --loader ts-node/esm ./node_modules/typeorm/cli.js -d src/database/data-source.ts migration:run',
    { stdio: 'inherit' },
  );
}
