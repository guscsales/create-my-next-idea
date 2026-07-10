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
      // Transitional alias for code not yet relocated into apps/backend
      // (auth, stripe, factory, trigger). Removed in the root-cleanup task.
      '@legacy': packages,
      'server-only': path.resolve(here, './vitest.server-only.stub.ts')
    }
  },
  test: {
    pool: 'threads',
    environment: 'happy-dom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    // Local app/lib tests plus the legacy packages that have no test runner of
    // their own (ui, factory, plugins/{auth,stripe,authorization}, trigger).
    // The extracted @repo packages (db, contracts, email, logger, config) run
    // their own `test:unit` via turbo and are intentionally excluded here.
    include: [
      `**/__tests__/**/*.{test,spec}.?(c|m)[jt]s?(x)`,
      `${packages}/ui${testGlob}`,
      `${packages}/factory${testGlob}`,
      `${packages}/plugins/auth${testGlob}`,
      `${packages}/plugins/stripe${testGlob}`,
      `${packages}/plugins/authorization${testGlob}`,
      `${packages}/trigger${testGlob}`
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
