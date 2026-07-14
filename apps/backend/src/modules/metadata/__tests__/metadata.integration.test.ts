import { db, schema } from '@repo/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AccountService } from '../account-service';
import { GlobalMetadataService } from '../global-metadata-service';
import { MetadataRepository } from '../metadata-repository';

/**
 * Integration tests for the metadata repository + services against a real
 * database. Ported from
 * `packages/factory/metadata/services/__tests__/metadata-service.integration.test.ts`
 * and adapted to the class-based (`AccountService` / `GlobalMetadataService` +
 * `MetadataRepository`) design. Covers user-metadata read/write and
 * global-metadata read/write (strings, arrays, nested objects, nulls).
 */
const repo = new MetadataRepository(db);
const accountService = new AccountService(repo);
const globalService = new GlobalMetadataService(repo);

async function resetDb() {
  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
}

beforeAll(resetDb);
afterAll(resetDb);

describe('Metadata - user metadata read/write', () => {
  it('returns empty metadata when nothing is stored', async () => {
    const metadata = await accountService.getUserMetadata(crypto.randomUUID());
    expect(metadata).toEqual({ locale: undefined });
  });

  it('persists and reads back a user locale', async () => {
    const userId = crypto.randomUUID();
    await accountService.upsertUserLocale(userId, 'pt');

    expect(await accountService.getUserLocale(userId)).toBe('pt');
    expect(await accountService.getUserMetadata(userId)).toEqual({
      locale: 'pt'
    });
  });

  it('overwrites an existing locale on re-upsert', async () => {
    const userId = crypto.randomUUID();
    await accountService.upsertUserLocale(userId, 'pt');
    await accountService.upsertUserLocale(userId, 'en');

    expect(await accountService.getUserLocale(userId)).toBe('en');
  });
});

describe('Metadata - global metadata read/write', () => {
  it('returns an empty object when no global metadata exists', async () => {
    expect(await globalService.getDefaultGlobalMetadata()).toEqual({});
  });

  it('persists strings, arrays, and nested objects', async () => {
    const updated = await globalService.upsertGlobalMetadata({
      appName: 'Create My Next Idea',
      authenticatedPaths: ['^/admin'],
      cmsSettings: { source: './.cms/database' }
    });

    expect(updated.appName).toBe('Create My Next Idea');
    expect(updated.authenticatedPaths).toEqual(['^/admin']);
    expect(updated.cmsSettings).toEqual({ source: './.cms/database' });

    // Verify it is durable via a fresh read.
    const reread = await globalService.getDefaultGlobalMetadata();
    expect(reread.appName).toBe('Create My Next Idea');
  });

  it('updates an existing global entry', async () => {
    await globalService.upsertGlobalMetadata({ appName: 'Original' });
    const updated = await globalService.upsertGlobalMetadata({
      appName: 'Updated'
    });

    expect(updated.appName).toBe('Updated');
  });

  it('handles null values', async () => {
    const updated = await globalService.upsertGlobalMetadata({
      appName: 'With Null',
      description: null
    });

    expect(updated.appName).toBe('With Null');
    expect(updated.description).toBeNull();
  });

  it('leaves the bag unchanged for an empty entry set', async () => {
    const before = await globalService.getDefaultGlobalMetadata();
    const after = await globalService.upsertGlobalMetadata({});

    expect(after).toEqual(before);
  });
});
