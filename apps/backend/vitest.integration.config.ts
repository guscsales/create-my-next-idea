import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const here = new URL('.', import.meta.url).pathname;
const appRoot = path.resolve(here, './');

export default defineConfig({
  // The auth module imports `@repo/email`'s React email templates (`.tsx`); the
  // react plugin owns the JSX transform (mirrors the unit config).
  plugins: [react()],
  resolve: {
    alias: {
      '@': appRoot
    }
  },
  test: {
    environment: 'node',
    // Absolute glob so the suite resolves the same way regardless of the cwd
    // the harness script runs vitest from (the shared run-integration-tests.sh
    // cd's to the repo root before invoking vitest).
    include: [`${appRoot}/**/*.integration.test.ts`],
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false
  }
});
