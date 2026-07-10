import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { defineConfig } from 'drizzle-kit';

/*
 * This config lives in `packages/db`, but `.env.local` lives at the repo
 * root. Load it explicitly (relative to this file, not `process.cwd()`) so
 * `bun --cwd packages/db db:generate` / `db:push` / `db:migrate` / `db:studio`
 * resolve env vars the same way whether run from the repo root or from
 * within the package. Packages must not depend on app-level env modules
 * (e.g. `@/env`), so this reads `process.env.DATABASE_URL` directly.
 */
const currentDir = fileURLToPath(new URL('.', import.meta.url));

if (process.env.USE_DOTENV) {
  config({ path: resolve(currentDir, '../../.env.local'), quiet: true });
}

export default defineConfig({
  out: './src/migrations',
  schema: './src/schemas/**',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? ''
  }
});
