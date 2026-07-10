import path from 'node:path';
import { defineConfig } from 'vitest/config';

const here = new URL('.', import.meta.url).pathname;
const appRoot = path.resolve(here, './');
const packages = path.resolve(here, '../../packages');

export default defineConfig({
  resolve: {
    alias: {
      // App-root imports (env.ts, app/api/*, lib/*) now live under apps/web-app.
      '@': appRoot,
      // Transitional alias for code not yet relocated into apps/backend
      // (auth, stripe, factory, trigger). Removed in the root-cleanup task.
      '@legacy': packages,
      'server-only': path.resolve(appRoot, './vitest.server-only.stub.ts')
    }
  },
  test: {
    environment: 'node',
    // Absolute globs so the suite resolves the same way regardless of the
    // cwd the harness script runs vitest from (turbo invokes it via the
    // shared run-integration-tests.sh, which cd's to the repo root).
    include: [
      `${appRoot}/**/*.integration.test.ts`,
      `${packages}/**/*.integration.test.ts`
    ],
    testTimeout: 30000,
    hookTimeout: 30000,
    fileParallelism: false
  }
});
