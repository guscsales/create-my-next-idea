import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountService } from '../account-service';
import type { MetadataRepository } from '../metadata-repository';

/**
 * Unit tests for `AccountService`, ported from
 * `packages/factory/metadata/services/__tests__/user-metadata-service.test.ts`.
 * The legacy free functions became service methods, so the mocked
 * `getMetadataByRelation` / `upsertMetadata` module become a mocked
 * `MetadataRepository` (`getByRelation` / `upsert`). Assertions are unchanged.
 */
const mockRepo = {
  getByRelation: vi.fn(),
  upsert: vi.fn()
};

const service = new AccountService(mockRepo as unknown as MetadataRepository);

beforeEach(() => vi.clearAllMocks());

describe('AccountService - getUserMetadata', () => {
  it('returns the locale when stored as a supported language code', async () => {
    mockRepo.getByRelation.mockResolvedValue({ locale: 'pt' });
    const result = await service.getUserMetadata('user-1');
    expect(result).toEqual({ locale: 'pt' });
    expect(mockRepo.getByRelation).toHaveBeenCalledWith('user-1', 'user');
  });

  it('returns undefined locale when nothing is stored', async () => {
    mockRepo.getByRelation.mockResolvedValue({});
    expect(await service.getUserMetadata('user-1')).toEqual({
      locale: undefined
    });
  });

  it('discards an unsupported locale value', async () => {
    mockRepo.getByRelation.mockResolvedValue({ locale: 'fr' });
    expect(await service.getUserMetadata('user-1')).toEqual({
      locale: undefined
    });
  });

  it('discards a non-string locale value', async () => {
    mockRepo.getByRelation.mockResolvedValue({ locale: { x: 1 } });
    expect(await service.getUserMetadata('user-1')).toEqual({
      locale: undefined
    });
  });
});

describe('AccountService - getUserLocale', () => {
  it('returns the stored locale', async () => {
    mockRepo.getByRelation.mockResolvedValue({ locale: 'en' });
    expect(await service.getUserLocale('user-1')).toBe('en');
  });

  it('returns null when no locale is stored', async () => {
    mockRepo.getByRelation.mockResolvedValue({});
    expect(await service.getUserLocale('user-1')).toBeNull();
  });
});

describe('AccountService - upsertUserLocale', () => {
  it('upserts a supported locale', async () => {
    await service.upsertUserLocale('user-1', 'pt');
    expect(mockRepo.upsert).toHaveBeenCalledWith('user-1', 'user', {
      locale: 'pt'
    });
  });

  it('throws on an unsupported locale', async () => {
    await expect(
      // @ts-expect-error testing rejection of bad input
      service.upsertUserLocale('user-1', 'fr')
    ).rejects.toThrow(/Invalid locale/);
    expect(mockRepo.upsert).not.toHaveBeenCalled();
  });
});

describe('AccountService - resolveUserLocale', () => {
  it('returns the stored locale when present', () => {
    expect(service.resolveUserLocale({ locale: 'pt' })).toBe('pt');
  });

  it('returns the default when metadata is null', () => {
    expect(service.resolveUserLocale(null)).toBe('en');
  });

  it('returns the default when locale is undefined', () => {
    expect(service.resolveUserLocale({})).toBe('en');
  });
});
