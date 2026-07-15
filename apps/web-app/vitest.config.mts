import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const here = new URL('.', import.meta.url).pathname;
const packages = path.resolve(here, '../../packages');
const testGlob = '/**/__tests__/**/*.{test,spec}.?(c|m)[jt]s?(x)';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(here, './'),
      'server-only': path.resolve(here, './vitest.server-only.stub.ts')
    }
  },
  test: {
    pool: 'threads',
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    // Local app/lib tests plus `@repo/ui`, which has no test runner of its own
    // and is exercised here. The other extracted @repo packages (db, contracts,
    // email, logger, config) run their own `test:unit` via turbo and are
    // intentionally excluded.
    include: [
      `**/__tests__/**/*.{test,spec}.?(c|m)[jt]s?(x)`,
      `${packages}/ui${testGlob}`
    ],
    exclude: [
      '**/*.integration.test.ts',
      `${packages}/**/*.integration.test.{ts,tsx}`,
      '**/node_modules/**',
      '.claude/**',
      '.trigger/**'
    ],
    coverage: {
      reporter: ['text', 'html'],
      reportsDirectory: './coverage'
    }
  }
});
