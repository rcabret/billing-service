import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vitest.config.js';

// The e2e tests need Postgres: create and migrate their own database first.
// Unit tests use vitest.config.ts alone and need nothing running.
export default mergeConfig(
  base,
  defineConfig({
    test: { globalSetup: ['test/support/global-setup.ts'] },
  }),
);
