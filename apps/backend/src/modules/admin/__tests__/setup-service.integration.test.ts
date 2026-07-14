import { db, schema } from '@repo/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConflictError } from '../../../lib/errors';
import { SetupRepository } from '../setup-repository';
import { SetupService } from '../setup-service';

/**
 * Integration tests for `SetupService` + `SetupRepository` against a real
 * database. Ported from
 * `packages/factory/setup/services/__tests__/setup-service.integration.test.ts`.
 * The legacy module-level cache flag is now a per-instance field, so a fresh
 * `SetupService` replaces the legacy `vi.resetModules()` reset.
 */
async function resetDb() {
  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.sessions);
  await db.delete(schema.accounts);
  await db.delete(schema.users);
}

beforeAll(resetDb);
afterAll(resetDb);

describe('SetupService - isSetupRequired', () => {
  it('returns true when no users exist', async () => {
    const service = new SetupService(new SetupRepository(db));
    expect(await service.isSetupRequired()).toBe(true);
  });

  it('returns false when users exist', async () => {
    await db.insert(schema.users).values({
      id: crypto.randomUUID(),
      name: 'Existing User',
      email: 'existing@example.com'
    });

    // Fresh instance resets the per-instance cache flag.
    const service = new SetupService(new SetupRepository(db));
    expect(await service.isSetupRequired()).toBe(false);
  });
});

describe('SetupService - performSetup', () => {
  it('provisions the first user then blocks a second setup', async () => {
    await resetDb();
    const service = new SetupService(new SetupRepository(db));

    await service.performSetup({
      name: 'First Admin',
      email: 'first@example.com'
    });

    const rows = await db.select().from(schema.users);
    expect(rows).toHaveLength(1);
    expect(rows[0].email).toBe('first@example.com');
    expect(rows[0].role).toBe('user');
    expect(rows[0].emailVerified).toBe(true);
    expect(rows[0].active).toBe(true);

    await expect(
      service.performSetup({ name: 'Second', email: 'second@example.com' })
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('SetupService - isOnboardingCompleted', () => {
  it('is false with no default org and true once it exists', async () => {
    await resetDb();
    const service = new SetupService(new SetupRepository(db));

    expect(await service.isOnboardingCompleted()).toBe(false);

    await db.insert(schema.organizations).values({
      id: crypto.randomUUID(),
      name: 'Default',
      slug: 'default'
    });

    expect(await service.isOnboardingCompleted()).toBe(true);
  });
});
