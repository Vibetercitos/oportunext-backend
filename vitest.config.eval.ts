import { defineConfig } from 'vitest/config';
import e2e from './vitest.config.e2e.js';

/**
 * Offline evaluation of the semantic search (`npm run eval:search`): needs
 * PostgreSQL with pgvector and loads the real model (it downloads ~130 MB
 * the first time), so it is not part of the unit or e2e runs.
 */
export default defineConfig({
  ...e2e,
  test: {
    ...e2e.test,
    include: ['test/search-eval/**/*.eval.ts'],
    testTimeout: 300_000,
    hookTimeout: 300_000,
  },
});
