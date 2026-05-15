import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    NEXT_PUBLIC_WEBSITE_URL: process.env.NEXT_PUBLIC_WEBSITE_URL
  }
}));

let listOrganizations: typeof import('../organization-service').listOrganizations;
let createOrganization: typeof import('../organization-service').createOrganization;
let updateOrganization: typeof import('../organization-service').updateOrganization;
let deleteOrganization: typeof import('../organization-service').deleteOrganization;
let regenerateApiKey: typeof import('../organization-service').regenerateApiKey;
let getOrganizationByApiKey: typeof import('../organization-service').getOrganizationByApiKey;
let db: typeof import('@/packages/plugins/database/primary/client').db;
let schema: typeof import('@/packages/plugins/database/primary/schema-map').schema;

beforeAll(async () => {
  const service = await import('../organization-service');
  listOrganizations = service.listOrganizations;
  createOrganization = service.createOrganization;
  updateOrganization = service.updateOrganization;
  deleteOrganization = service.deleteOrganization;
  regenerateApiKey = service.regenerateApiKey;
  getOrganizationByApiKey = service.getOrganizationByApiKey;

  const dbMod = await import('@/packages/plugins/database/primary/client');
  db = dbMod.db;

  const schemaMod = await import(
    '@/packages/plugins/database/primary/schema-map'
  );
  schema = schemaMod.schema;

  // Clean up all related tables from previous test runs
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
});

afterAll(async () => {
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
});

describe('Organization Service - listOrganizations', () => {
  it('should return empty list when no organizations exist', async () => {
    const result = await listOrganizations();

    expect(result.data).toEqual([]);
    expect(result.pagination).toEqual({
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0
    });
  });

  it('should list organizations with pagination', async () => {
    // Create test organizations
    for (let i = 1; i <= 5; i++) {
      await createOrganization({
        name: `Org ${i.toString().padStart(2, '0')}`,
        slug: `org-${i.toString().padStart(2, '0')}`
      });
    }

    const result = await listOrganizations({ page: 1, pageSize: 2 });

    expect(result.data).toHaveLength(2);
    expect(result.pagination.total).toBe(5);
    expect(result.pagination.totalPages).toBe(3);
    expect(result.pagination.page).toBe(1);
  });

  it('should support sorting by name descending', async () => {
    const result = await listOrganizations({
      sortBy: 'name',
      sortDirection: 'desc',
      pageSize: 5
    });

    expect(result.data[0].name).toBe('Org 05');
    expect(result.data[4].name).toBe('Org 01');
  });

  it('should support search filtering', async () => {
    const result = await listOrganizations({ search: 'Org 03' });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].slug).toBe('org-03');
  });

  it('should support search by slug', async () => {
    const result = await listOrganizations({ search: 'org-03' });

    expect(result.data).toHaveLength(1);
    expect(result.data[0].name).toBe('Org 03');
  });

  it('should support case-insensitive search', async () => {
    const lowercase = await listOrganizations({ search: 'org 03' });
    const uppercase = await listOrganizations({ search: 'ORG 03' });
    const mixed = await listOrganizations({ search: 'oRg 03' });

    expect(lowercase.data).toHaveLength(1);
    expect(uppercase.data).toHaveLength(1);
    expect(mixed.data).toHaveLength(1);
    expect(lowercase.data[0].slug).toBe('org-03');
  });

  it('should return second page correctly', async () => {
    const result = await listOrganizations({ page: 2, pageSize: 2 });

    expect(result.data).toHaveLength(2);
    expect(result.pagination.page).toBe(2);
  });
});

describe('Organization Service - createOrganization', () => {
  it('should create an organization with required fields', async () => {
    const org = await createOrganization({
      name: 'New Corp',
      slug: 'new-corp'
    });

    expect(org.id).toBeDefined();
    expect(org.name).toBe('New Corp');
    expect(org.slug).toBe('new-corp');
    expect(org.logo).toBeNull();
    expect(org.businessDescription).toBeNull();
    expect(org.createdAt).toBeDefined();
  });

  it('should auto-generate a public key starting with cmni_', async () => {
    const org = await createOrganization({
      name: 'Key Corp',
      slug: 'key-corp'
    });

    expect(org.apiKey).toBeDefined();
    expect(org.apiKey!.startsWith('cmni_')).toBe(true);
    expect(org.apiKey!.replace('cmni_', '').length).toBe(32);
  });

  it('should create an organization with all fields', async () => {
    const org = await createOrganization({
      name: 'Full Corp',
      slug: 'full-corp',
      logo: 'https://example.com/logo.png',
      businessDescription: 'Some business description'
    });

    expect(org.logo).toBe('https://example.com/logo.png');
    expect(org.businessDescription).toBe('Some business description');
  });

  it('should reject duplicate slugs', async () => {
    await expect(
      createOrganization({ name: 'Duplicate', slug: 'new-corp' })
    ).rejects.toThrow('slug already exists');
  });
});

describe('Organization Service - updateOrganization', () => {
  it('should update organization name', async () => {
    const org = await createOrganization({
      name: 'Update Test',
      slug: 'update-test'
    });

    const updated = await updateOrganization(org.id, {
      name: 'Updated Name'
    });

    expect(updated.name).toBe('Updated Name');
    expect(updated.slug).toBe('update-test');
  });

  it('should update organization slug', async () => {
    const org = await createOrganization({
      name: 'Slug Test',
      slug: 'slug-test'
    });

    const updated = await updateOrganization(org.id, {
      slug: 'slug-test-updated'
    });

    expect(updated.slug).toBe('slug-test-updated');
  });

  it('should reject duplicate slug on update', async () => {
    await createOrganization({
      name: 'Existing Slug',
      slug: 'existing-slug'
    });

    const org = await createOrganization({
      name: 'Another Org',
      slug: 'another-org'
    });

    await expect(
      updateOrganization(org.id, { slug: 'existing-slug' })
    ).rejects.toThrow('slug already exists');
  });

  it('should throw when organization not found', async () => {
    await expect(
      updateOrganization('non-existent-id', { name: 'Test' })
    ).rejects.toThrow('Organization not found');
  });
});

describe('Organization Service - deleteOrganization', () => {
  it('should delete an organization', async () => {
    const org = await createOrganization({
      name: 'Delete Test',
      slug: 'delete-test'
    });

    await deleteOrganization(org.id);

    const result = await listOrganizations({ search: 'Delete Test' });
    expect(result.data).toHaveLength(0);
  });

  it('should throw when organization not found', async () => {
    await expect(deleteOrganization('non-existent-id')).rejects.toThrow(
      'Organization not found'
    );
  });
});

describe('Organization Service - regenerateApiKey', () => {
  it('should generate a new key different from the original', async () => {
    const org = await createOrganization({
      name: 'Regen Corp',
      slug: 'regen-corp'
    });

    const originalKey = org.apiKey;
    const result = await regenerateApiKey(org.id);

    expect(result.apiKey).toBeDefined();
    expect(result.apiKey.startsWith('cmni_')).toBe(true);
    expect(result.apiKey).not.toBe(originalKey);
  });

  it('should throw when organization not found', async () => {
    await expect(regenerateApiKey('non-existent-id')).rejects.toThrow(
      'Organization not found'
    );
  });
});

describe('Organization Service - getOrganizationByApiKey', () => {
  it('should find organization by public key', async () => {
    const org = await createOrganization({
      name: 'Lookup Corp',
      slug: 'lookup-corp'
    });

    const found = await getOrganizationByApiKey(org.apiKey!);

    expect(found).not.toBeNull();
    expect(found!.id).toBe(org.id);
    expect(found!.name).toBe('Lookup Corp');
  });

  it('should return null for non-existent key', async () => {
    const found = await getOrganizationByApiKey('cmni_nonexistent');

    expect(found).toBeNull();
  });
});
