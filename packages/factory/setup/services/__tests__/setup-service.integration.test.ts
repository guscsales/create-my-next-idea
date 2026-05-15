import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    NEXT_PUBLIC_WEBSITE_URL: process.env.NEXT_PUBLIC_WEBSITE_URL
  }
}));

let isSetupRequired: typeof import('../setup-service').isSetupRequired;
let db: typeof import('@/packages/plugins/database/primary/client').db;
let schema: typeof import('@/packages/plugins/database/primary/schema-map').schema;

beforeAll(async () => {
  const service = await import('../setup-service');
  isSetupRequired = service.isSetupRequired;

  const dbMod = await import('@/packages/plugins/database/primary/client');
  db = dbMod.db;

  const schemaMod = await import(
    '@/packages/plugins/database/primary/schema-map'
  );
  schema = schemaMod.schema;

  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.sessions);
  await db.delete(schema.accounts);
  await db.delete(schema.users);
});

afterAll(async () => {
  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.sessions);
  await db.delete(schema.accounts);
  await db.delete(schema.users);
});

describe('Setup Service - isSetupRequired', () => {
  it('should return true when no users exist', async () => {
    const result = await isSetupRequired();
    expect(result).toBe(true);
  });

  it('should return false when users exist', async () => {
    await db.insert(schema.users).values({
      id: crypto.randomUUID(),
      name: 'Existing User',
      email: 'existing@example.com'
    });

    // Re-import to reset the cached flag
    vi.resetModules();
    vi.mock('@/env', () => ({
      env: {
        DATABASE_URL: process.env.DATABASE_URL,
        BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
        BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
        NEXT_PUBLIC_WEBSITE_URL: process.env.NEXT_PUBLIC_WEBSITE_URL
      }
    }));

    const service = await import('../setup-service');
    const result = await service.isSetupRequired();
    expect(result).toBe(false);
  });
});
