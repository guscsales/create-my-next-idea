import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    ENCRYPTION_SECRET:
      'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2'
  }
}));

vi.mock('@/packages/plugins/database/primary/client', () => ({
  db: {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue([]),
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    onConflictDoUpdate: vi.fn().mockResolvedValue(undefined)
  }
}));

vi.mock('@/packages/plugins/database/primary/schema-map', () => ({
  schema: {
    metadata: {
      key: 'key',
      relationId: 'relation_id',
      relationType: 'relation_type',
      value: 'value',
      updatedAt: 'updated_at'
    }
  }
}));

import { decrypt } from '@/packages/factory/encryption';
import { upsertEncryptedMetadata } from '../metadata-service';

describe('upsertEncryptedMetadata', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('encrypts non-null values before storing', async () => {
    const { db } = await import('@/packages/plugins/database/primary/client');
    const insertMock = vi.mocked(db.insert);

    await upsertEncryptedMetadata('org-123', 'organization', {
      credentials: { googleAnalytics: { measurementId: 'G-ABC123' } }
    });

    expect(insertMock).toHaveBeenCalled();
    const valuesCall = vi.mocked(db.insert('').values);
    const storedValues = valuesCall.mock.calls[0][0] as {
      key: string;
      value: string | null;
    }[];
    const credentialsEntry = storedValues.find(
      (v: { key: string; value: string | null }) => v.key === 'credentials'
    );

    expect(credentialsEntry).toBeDefined();
    expect(credentialsEntry.value).toMatch(/^ev:/);

    // Verify the encrypted value decrypts back to the original
    const decrypted = JSON.parse(decrypt(credentialsEntry.value));
    expect(decrypted).toEqual({
      googleAnalytics: { measurementId: 'G-ABC123' }
    });
  });

  it('passes null values through without encryption', async () => {
    const { db } = await import('@/packages/plugins/database/primary/client');

    await upsertEncryptedMetadata('org-123', 'organization', {
      credentials: null
    });

    const valuesCall = vi.mocked(db.insert('').values);
    const storedValues = valuesCall.mock.calls[0][0] as {
      key: string;
      value: string | null;
    }[];
    const credentialsEntry = storedValues.find(
      (v: { key: string; value: string | null }) => v.key === 'credentials'
    );

    expect(credentialsEntry).toBeDefined();
    expect(credentialsEntry.value).toBeNull();
  });

  it('passes undefined values through without encryption', async () => {
    const { db } = await import('@/packages/plugins/database/primary/client');

    await upsertEncryptedMetadata('org-123', 'organization', {
      credentials: undefined
    });

    const valuesCall = vi.mocked(db.insert('').values);
    const storedValues = valuesCall.mock.calls[0][0] as {
      key: string;
      value: string | null;
    }[];
    const credentialsEntry = storedValues.find(
      (v: { key: string; value: string | null }) => v.key === 'credentials'
    );

    expect(credentialsEntry).toBeDefined();
    expect(credentialsEntry.value).toBeNull();
  });

  it('does nothing when entries is empty', async () => {
    const { db } = await import('@/packages/plugins/database/primary/client');
    const insertMock = vi.mocked(db.insert);
    insertMock.mockClear();

    await upsertEncryptedMetadata('org-123', 'organization', {});

    expect(insertMock).not.toHaveBeenCalled();
  });
});
