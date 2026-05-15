import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    NEXT_PUBLIC_WEBSITE_URL: process.env.NEXT_PUBLIC_WEBSITE_URL
  }
}));

let getMetadataByRelation: typeof import('../metadata-service').getMetadataByRelation;
let upsertMetadata: typeof import('../metadata-service').upsertMetadata;
let getDefaultGlobalMetadata: typeof import('../metadata-service').getDefaultGlobalMetadata;
let db: typeof import('@/packages/plugins/database/primary/client').db;
let schema: typeof import('@/packages/plugins/database/primary/schema-map').schema;

beforeAll(async () => {
  const service = await import('../metadata-service');
  getMetadataByRelation = service.getMetadataByRelation;
  upsertMetadata = service.upsertMetadata;
  getDefaultGlobalMetadata = service.getDefaultGlobalMetadata;

  const dbMod = await import('@/packages/plugins/database/primary/client');
  db = dbMod.db;

  const schemaMod = await import(
    '@/packages/plugins/database/primary/schema-map'
  );
  schema = schemaMod.schema;

  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
});

afterAll(async () => {
  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
});

describe('Metadata Service - getMetadataByRelation', () => {
  it('should return empty object when no metadata exists', async () => {
    const result = await getMetadataByRelation(
      'non-existent-id',
      'organization'
    );
    expect(result).toEqual({});
  });
});

describe('Metadata Service - upsertMetadata', () => {
  it('should insert new metadata entries', async () => {
    const relationId = crypto.randomUUID();

    await upsertMetadata(relationId, 'organization', {
      appName: 'Test App',
      metaDescription: 'A test description'
    });

    const result = await getMetadataByRelation(relationId, 'organization');
    expect(result).toEqual({
      appName: 'Test App',
      metaDescription: 'A test description'
    });
  });

  it('should update existing metadata entries', async () => {
    const relationId = crypto.randomUUID();

    await upsertMetadata(relationId, 'organization', {
      appName: 'Original Name'
    });

    await upsertMetadata(relationId, 'organization', {
      appName: 'Updated Name'
    });

    const result = await getMetadataByRelation(relationId, 'organization');
    expect(result.appName).toBe('Updated Name');
  });

  it('should handle null values', async () => {
    const relationId = crypto.randomUUID();

    await upsertMetadata(relationId, 'organization', {
      appName: 'Test',
      description: null
    });

    const result = await getMetadataByRelation(relationId, 'organization');
    expect(result.appName).toBe('Test');
    expect(result.description).toBeNull();
  });

  it('should do nothing when entries is empty', async () => {
    const relationId = crypto.randomUUID();
    await upsertMetadata(relationId, 'organization', {});
    const result = await getMetadataByRelation(relationId, 'organization');
    expect(result).toEqual({});
  });
});

describe('Metadata Service - getDefaultGlobalMetadata', () => {
  it('should return empty object when no global metadata exists', async () => {
    const result = await getDefaultGlobalMetadata();
    expect(result).toEqual({});
  });

  it('should return global metadata entries', async () => {
    await upsertMetadata('global', 'global', {
      appName: 'Create My Next Idea',
      authenticatedPaths: ['^/admin'],
      cmsSettings: { source: './.cms/database' }
    });

    const result = await getDefaultGlobalMetadata();
    expect(result.appName).toBe('Create My Next Idea');
    expect(result.authenticatedPaths).toEqual(['^/admin']);
    expect(result.cmsSettings).toEqual({ source: './.cms/database' });
  });
});
