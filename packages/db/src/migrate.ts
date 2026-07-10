import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

/*
 * Resolve paths relative to this package (not `process.cwd()`), so this
 * script behaves the same whether it's invoked from the repo root or from
 * `packages/db` directly (e.g. via `bun --cwd packages/db`).
 */
const currentDir = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(currentDir, '../../..');

const nodeEnv = process.env.NODE_ENV ?? 'development';

if (nodeEnv === 'development') {
  config({ path: resolve(repoRoot, '.env.local'), quiet: true });
} else if (nodeEnv === 'production') {
  config({ path: resolve(repoRoot, '.env.prod'), quiet: true });
}

(async () => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  const migrationClient = postgres(databaseUrl, { max: 1 });
  const db = drizzle(migrationClient);

  await migrate(db, {
    migrationsFolder: resolve(currentDir, 'migrations')
  });
  await migrationClient.end();
})();
