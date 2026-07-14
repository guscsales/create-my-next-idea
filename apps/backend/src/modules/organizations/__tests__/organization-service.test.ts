import { beforeEach, describe, expect, it, vi } from 'vitest';

// AES needs a valid 32-byte (64 hex char) key. `@/env` aliases to
// `apps/backend/env.ts` — the same module `../../lib/encryption` imports via
// `../../env` — so this mock covers the encryption path.
vi.mock('@/env', () => ({
  env: {
    ENCRYPTION_SECRET:
      'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2'
  }
}));

const { OrganizationService } = await import('../organization-service');
const { decrypt } = await import('../../../lib/encryption');
const { ConflictError, NotFoundError } = await import('../../../lib/errors');

type RepoMock = {
  findBySlug: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
  setApiKey: ReturnType<typeof vi.fn>;
  upsertMetadata: ReturnType<typeof vi.fn>;
};

let repo: RepoMock;
let service: InstanceType<typeof OrganizationService>;

beforeEach(() => {
  repo = {
    findBySlug: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    setApiKey: vi.fn(),
    upsertMetadata: vi.fn()
  };
  // biome-ignore lint/suspicious/noExplicitAny: partial repo mock for unit isolation
  service = new OrganizationService(repo as any);
});

describe('OrganizationService business rules', () => {
  it('rejects a duplicate slug on create with a ConflictError', async () => {
    repo.findBySlug.mockResolvedValue({ id: 'existing' });

    await expect(
      service.createOrganization({ name: 'Acme', slug: 'acme' })
    ).rejects.toBeInstanceOf(ConflictError);
    expect(repo.insert).not.toHaveBeenCalled();
  });

  it('rejects a duplicate slug on update (different org) with a ConflictError', async () => {
    repo.findBySlug.mockResolvedValue({ id: 'other-org' });

    await expect(
      service.updateOrganization('org-1', { slug: 'taken' })
    ).rejects.toBeInstanceOf(ConflictError);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('allows updating an org to its own slug', async () => {
    repo.findBySlug.mockResolvedValue({ id: 'org-1' });
    repo.update.mockResolvedValue({ id: 'org-1', slug: 'acme' });

    await expect(
      service.updateOrganization('org-1', { slug: 'acme' })
    ).resolves.toEqual({ id: 'org-1', slug: 'acme' });
  });

  it('throws NotFoundError when updating a missing org', async () => {
    repo.update.mockResolvedValue(undefined);

    await expect(
      service.updateOrganization('missing', { name: 'X' })
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('throws NotFoundError when deleting a missing org', async () => {
    repo.delete.mockResolvedValue(undefined);

    await expect(service.deleteOrganization('missing')).rejects.toBeInstanceOf(
      NotFoundError
    );
  });

  it('throws NotFoundError when regenerating a missing org key', async () => {
    repo.setApiKey.mockResolvedValue(undefined);

    await expect(service.regenerateApiKey('missing')).rejects.toBeInstanceOf(
      NotFoundError
    );
  });

  it('regenerates a cmni_-prefixed api key', async () => {
    repo.setApiKey.mockImplementation(async (_id: string, apiKey: string) => ({
      apiKey
    }));

    const result = await service.regenerateApiKey('org-1');
    expect(result.apiKey.startsWith('cmni_')).toBe(true);
  });
});

describe('OrganizationService credentials encryption (secrets never plaintext)', () => {
  it('encrypts every non-null value at rest (ev: prefix, plaintext absent)', async () => {
    await service.upsertEncryptedOrganizationMetadata('org-1', {
      stripeSecretKey: 'sk_live_SUPER_SECRET',
      config: { token: 'oauth-token-123' }
    });

    expect(repo.upsertMetadata).toHaveBeenCalledTimes(1);
    const [relationId, relationType, entries] =
      repo.upsertMetadata.mock.calls[0];
    expect(relationId).toBe('org-1');
    expect(relationType).toBe('organization');

    // Each stored value is AES ciphertext, never the raw secret.
    expect(entries.stripeSecretKey.startsWith('ev:')).toBe(true);
    expect(entries.config.startsWith('ev:')).toBe(true);
    const serialized = JSON.stringify(entries);
    expect(serialized).not.toContain('sk_live_SUPER_SECRET');
    expect(serialized).not.toContain('oauth-token-123');

    // …and it round-trips back to the original plaintext when decrypted.
    expect(decrypt(entries.stripeSecretKey)).toBe('sk_live_SUPER_SECRET');
    expect(decrypt(entries.config)).toBe(
      JSON.stringify({ token: 'oauth-token-123' })
    );
  });

  it('preserves null/undefined entries without encrypting them', async () => {
    await service.upsertEncryptedOrganizationMetadata('org-1', {
      cleared: null
    });

    const [, , entries] = repo.upsertMetadata.mock.calls[0];
    expect(entries.cleared).toBeNull();
  });
});
