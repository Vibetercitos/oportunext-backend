import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

/**
 * Offline evaluation of the academic-field classifier (`npm run eval:fields`):
 * loads the real embedding model (cached in CI, ~130 MB the first time) but
 * needs no database, so it is not part of the unit or e2e runs.
 */
export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    root: './',
    include: ['test/field-eval/**/*.eval.ts'],
    testTimeout: 300_000,
    hookTimeout: 300_000,
  },
});
