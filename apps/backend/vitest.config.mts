import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const here = new URL('.', import.meta.url).pathname;
const testGlob = '/**/__tests__/**/*.{test,spec}.?(c|m)[jt]s?(x)';

export default defineConfig({
  // The auth module imports `@repo/email`'s React email templates (`.tsx`).
  // The base tsconfig sets `jsx: preserve`, which Vite/esbuild rejects, so the
  // react plugin owns the JSX transform (same setup as the email + web-app
  // suites).
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(here, './')
    }
  },
  test: {
    environment: 'node',
    globals: true,
    // env.ts validates required vars at import time. The unit suite imports the
    // Elysia app (which imports env.ts), so provide harmless placeholders here
    // instead of forcing every test to mock the module.
    env: {
      DATABASE_URL: 'postgres://user:password@localhost:5432/test',
      BETTER_AUTH_SECRET: 'test-secret-that-is-at-least-32-chars-long',
      BETTER_AUTH_URL: 'http://localhost:2610',
      BETTER_AUTH_ALLOWED_ORIGINS: 'http://localhost:2609',
      STRIPE_SECRET_KEY: 'sk_test_placeholder',
      STRIPE_WEBHOOK_SECRET: 'whsec_test_placeholder',
      RESEND_API_KEY: 're_test_placeholder',
      RESEND_FROM_EMAIL: 'test@example.com',
      TRIGGER_SECRET_KEY: 'tr_test_placeholder',
      ENCRYPTION_SECRET: 'test-encryption-secret-min-32-chars-long',
      INTERNAL_API_KEY: 'internal-test-key',
      WEBSITE_URL: 'http://localhost:2609',
      PORT: '2610'
    },
    include: [`.${testGlob}`],
    exclude: ['**/*.integration.test.ts', '**/node_modules/**', '**/dist/**'],
    coverage: {
      reporter: ['text', 'html'],
      reportsDirectory: './coverage'
    }
  }
});
