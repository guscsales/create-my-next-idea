import path from 'node:path';
import { defineConfig } from 'vitest/config';

const here = new URL('.', import.meta.url).pathname;
const appRoot = path.resolve(here, './');

export default defineConfig({
  resolve: {
    alias: {
      // App-root imports (env.ts, lib/*) live under apps/web-app.
      '@': appRoot,
      'server-only': path.resolve(appRoot, './vitest.server-only.stub.ts')
    }
  },
  test: {
    environment: 'node',
    // Absolute glob so the suite resolves the same way regardless of the
    // cwd the harness script runs vitest from (turbo invokes it via the
    // shared run-integration-tests.sh, which cd's to the repo root).
    include: [`${appRoot}/**/*.integration.test.ts`],
    passWithNoTests: true,
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false
  }
});
