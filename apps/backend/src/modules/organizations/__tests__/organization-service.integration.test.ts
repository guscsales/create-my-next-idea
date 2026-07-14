import { db, schema, subscriptions } from '@repo/db';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ConflictError, NotFoundError } from '../../../lib/errors';
import { OrganizationRepository } from '../organization-repository';
import { OrganizationService } from '../organization-service';

/**
 * Integration tests for the Organizations service + repository against a real
 * database. Ported from
 * `packages/factory/organizations/services/__tests__/organization-service.integration.test.ts`.
 * Slug-uniqueness and missing-org rules now surface as `ConflictError` /
 * `NotFoundError` (the shared domain errors) instead of bare `Error`s.
 */
const service = new OrganizationService(new OrganizationRepository(db));

async function resetDb() {
  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(subscriptions);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
}

beforeEach(resetDb);
afterAll(resetDb);

describe('OrganizationService - listOrganizations', () => {
  it('returns an empty list when no organizations exist', async () => {
    const result = await service.listOrganizations();

    expect(result.data).toEqual([]);
    expect(result.pagination).toEqual({
      page: 1,
      pageSize: 20,
      total: 0,
      totalPages: 0
    });
  });

  it('lists organizations with pagination', async () => {
    for (let i = 1; i <= 5; i++) {
      await service.createOrganization({
        name: `Org ${i.toString().padStart(2, '0')}`,
        slug: `org-${i.toString().padStart(2, '0')}`
      });
    }

    const result = await service.listOrganizations({ page: 1, pageSize: 2 });

    expect(result.data).toHaveLength(2);
    expect(result.pagination.total).toBe(5);
    expect(result.pagination.totalPages).toBe(3);
    expect(result.pagination.page).toBe(1);
  });

  it('supports sorting by name descending', async () => {
    for (let i = 1; i <= 5; i++) {
      await service.createOrganization({
        name: `Org ${i.toString().padStart(2, '0')}`,
        slug: `org-${i.toString().padStart(2, '0')}`
      });
    }

    const result = await service.listOrganizations({
      sortBy: 'name',
      sortDirection: 'desc',
      pageSize: 5
    });

    expect(result.data[0].name).toBe('Org 05');
    expect(result.data[4].name).toBe('Org 01');
  });

  it('supports search by name and slug (case-insensitive)', async () => {
    await service.createOrganization({ name: 'Org 03', slug: 'org-03' });

    const byName = await service.listOrganizations({ search: 'Org 03' });
    const bySlug = await service.listOrganizations({ search: 'org-03' });
    const mixed = await service.listOrganizations({ search: 'oRg 03' });

    expect(byName.data).toHaveLength(1);
    expect(byName.data[0].slug).toBe('org-03');
    expect(bySlug.data).toHaveLength(1);
    expect(bySlug.data[0].name).toBe('Org 03');
    expect(mixed.data).toHaveLength(1);
  });

  it('returns the second page correctly', async () => {
    for (let i = 1; i <= 5; i++) {
      await service.createOrganization({
        name: `Org ${i.toString().padStart(2, '0')}`,
        slug: `org-${i.toString().padStart(2, '0')}`
      });
    }

    const result = await service.listOrganizations({ page: 2, pageSize: 2 });

    expect(result.data).toHaveLength(2);
    expect(result.pagination.page).toBe(2);
  });
});

describe('OrganizationService - createOrganization', () => {
  it('creates an organization with required fields', async () => {
    const org = await service.createOrganization({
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

  it('auto-generates a public key starting with cmni_ (32-char hash)', async () => {
    const org = await service.createOrganization({
      name: 'Key Corp',
      slug: 'key-corp'
    });

    expect(org.apiKey).toBeDefined();
    expect(org.apiKey!.startsWith('cmni_')).toBe(true);
    expect(org.apiKey!.replace('cmni_', '').length).toBe(32);
  });

  it('creates an organization with all fields', async () => {
    const org = await service.createOrganization({
      name: 'Full Corp',
      slug: 'full-corp',
      logo: 'https://example.com/logo.png',
      businessDescription: 'Some business description'
    });

    expect(org.logo).toBe('https://example.com/logo.png');
    expect(org.businessDescription).toBe('Some business description');
  });

  it('rejects duplicate slugs with a ConflictError', async () => {
    await service.createOrganization({ name: 'First', slug: 'dupe-slug' });

    await expect(
      service.createOrganization({ name: 'Second', slug: 'dupe-slug' })
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

describe('OrganizationService - updateOrganization', () => {
  it('updates the organization name and slug', async () => {
    const org = await service.createOrganization({
      name: 'Update Test',
      slug: 'update-test'
    });

    const renamed = await service.updateOrganization(org.id, {
      name: 'Updated Name'
    });
    expect(renamed.name).toBe('Updated Name');
    expect(renamed.slug).toBe('update-test');

    const reslugged = await service.updateOrganization(org.id, {
      slug: 'update-test-2'
    });
    expect(reslugged.slug).toBe('update-test-2');
  });

  it('rejects a duplicate slug on update with a ConflictError', async () => {
    await service.createOrganization({ name: 'Existing', slug: 'existing' });
    const org = await service.createOrganization({
      name: 'Another',
      slug: 'another'
    });

    await expect(
      service.updateOrganization(org.id, { slug: 'existing' })
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('throws NotFoundError when the organization does not exist', async () => {
    await expect(
      service.updateOrganization('non-existent-id', { name: 'Test' })
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('OrganizationService - deleteOrganization', () => {
  it('deletes an organization', async () => {
    const org = await service.createOrganization({
      name: 'Delete Test',
      slug: 'delete-test'
    });

    await service.deleteOrganization(org.id);

    const result = await service.listOrganizations({ search: 'Delete Test' });
    expect(result.data).toHaveLength(0);
  });

  it('throws NotFoundError when the organization does not exist', async () => {
    await expect(
      service.deleteOrganization('non-existent-id')
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('OrganizationService - regenerateApiKey / getOrganizationByApiKey', () => {
  it('generates a new key different from the original', async () => {
    const org = await service.createOrganization({
      name: 'Regen Corp',
      slug: 'regen-corp'
    });

    const result = await service.regenerateApiKey(org.id);

    expect(result.apiKey.startsWith('cmni_')).toBe(true);
    expect(result.apiKey).not.toBe(org.apiKey);
  });

  it('throws NotFoundError when regenerating a missing org', async () => {
    await expect(
      service.regenerateApiKey('non-existent-id')
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('finds an organization by its public key and returns null otherwise', async () => {
    const org = await service.createOrganization({
      name: 'Lookup Corp',
      slug: 'lookup-corp'
    });

    const found = await service.getOrganizationByApiKey(org.apiKey!);
    expect(found?.id).toBe(org.id);

    const missing = await service.getOrganizationByApiKey('cmni_nonexistent');
    expect(missing).toBeNull();
  });
});

describe('OrganizationService - listAllOrganizations', () => {
  it('returns id/name/slug for every organization, sorted by name', async () => {
    await service.createOrganization({ name: 'Zeta', slug: 'zeta' });
    await service.createOrganization({ name: 'Alpha', slug: 'alpha' });

    const all = await service.listAllOrganizations();

    expect(all).toHaveLength(2);
    expect(all[0]).toEqual(
      expect.objectContaining({ name: 'Alpha', slug: 'alpha' })
    );
    expect(all[0]).not.toHaveProperty('apiKey');
    expect(all[1].name).toBe('Zeta');
  });
});

describe('OrganizationService - listOrganizationMembers', () => {
  it('returns members joined with their user rows', async () => {
    const org = await service.createOrganization({
      name: 'Members Corp',
      slug: 'members-corp'
    });
    const userId = crypto.randomUUID();
    await db.insert(schema.users).values({
      id: userId,
      name: 'Member One',
      email: 'member-one@example.com',
      emailVerified: false,
      active: true
    });
    await db.insert(schema.members).values({
      id: crypto.randomUUID(),
      organizationId: org.id,
      userId,
      role: 'owner'
    });

    const members = await service.listOrganizationMembers(org.id);

    expect(members).toHaveLength(1);
    expect(members[0].userId).toBe(userId);
    expect(members[0].userEmail).toBe('member-one@example.com');
    expect(members[0].role).toBe('owner');
  });
});

describe('OrganizationService - metadata', () => {
  it('upserts and reads back organization metadata (JSON round-trip)', async () => {
    const org = await service.createOrganization({
      name: 'Meta Corp',
      slug: 'meta-corp'
    });

    // A freshly created org starts with an empty metadata bag.
    expect(await service.getOrganizationMetadata(org.id)).toEqual({});

    const updated = await service.upsertOrganizationMetadata(org.id, {
      theme: 'dark',
      settings: JSON.stringify({ locale: 'en' })
    });

    expect(updated.theme).toBe('dark');
    expect(updated.settings).toEqual({ locale: 'en' });
  });

  it('stores metadata under the organization relation type', async () => {
    const org = await service.createOrganization({
      name: 'Rel Corp',
      slug: 'rel-corp'
    });
    await service.upsertOrganizationMetadata(org.id, { theme: 'light' });

    const [row] = await db
      .select()
      .from(schema.metadata)
      .where(
        and(
          eq(schema.metadata.relationId, org.id),
          eq(schema.metadata.key, 'theme')
        )
      );

    expect(row?.relationType).toBe('organization');
    expect(row?.value).toBe('light');
  });
});
