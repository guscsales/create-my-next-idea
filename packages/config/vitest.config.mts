import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      // `index.ts` still imports the root `env.ts` (not yet extracted into a
      // workspace package). This alias mirrors the root tsconfig's `@/*` so
      // the package resolves and can be tested standalone.
      '@': path.resolve(new URL('.', import.meta.url).pathname, '../..')
    }
  },
  test: {
    environment: 'node',
    globals: true
  }
});
