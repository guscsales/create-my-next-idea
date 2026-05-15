import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetMetadataByRelation = vi.fn();
const mockUpsertMetadata = vi.fn();

vi.mock('@/env', () => ({ env: {} }));

vi.mock('../metadata-service', () => ({
  getMetadataByRelation: (...args: unknown[]) =>
    mockGetMetadataByRelation(...args),
  upsertMetadata: (...args: unknown[]) => mockUpsertMetadata(...args)
}));

const { getUserLocale, getUserMetadata, resolveUserLocale, upsertUserLocale } =
  await import('../user-metadata-service');

describe('getUserMetadata', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the locale when stored as a supported language code', async () => {
    mockGetMetadataByRelation.mockResolvedValue({ locale: 'pt' });
    const result = await getUserMetadata('user-1');
    expect(result).toEqual({ locale: 'pt' });
    expect(mockGetMetadataByRelation).toHaveBeenCalledWith('user-1', 'user');
  });

  it('returns undefined locale when nothing is stored', async () => {
    mockGetMetadataByRelation.mockResolvedValue({});
    const result = await getUserMetadata('user-1');
    expect(result).toEqual({ locale: undefined });
  });

  it('discards an unsupported locale value', async () => {
    mockGetMetadataByRelation.mockResolvedValue({ locale: 'fr' });
    const result = await getUserMetadata('user-1');
    expect(result).toEqual({ locale: undefined });
  });

  it('discards a non-string locale value', async () => {
    mockGetMetadataByRelation.mockResolvedValue({ locale: { x: 1 } });
    const result = await getUserMetadata('user-1');
    expect(result).toEqual({ locale: undefined });
  });
});

describe('getUserLocale', () => {
  beforeEach(() => vi.clearAllMocks());

  it('returns the stored locale', async () => {
    mockGetMetadataByRelation.mockResolvedValue({ locale: 'en' });
    expect(await getUserLocale('user-1')).toBe('en');
  });

  it('returns null when no locale is stored', async () => {
    mockGetMetadataByRelation.mockResolvedValue({});
    expect(await getUserLocale('user-1')).toBeNull();
  });
});

describe('upsertUserLocale', () => {
  beforeEach(() => vi.clearAllMocks());

  it('upserts a supported locale', async () => {
    await upsertUserLocale('user-1', 'pt');
    expect(mockUpsertMetadata).toHaveBeenCalledWith('user-1', 'user', {
      locale: 'pt'
    });
  });

  it('throws on an unsupported locale', async () => {
    await expect(
      // @ts-expect-error testing rejection of bad input
      upsertUserLocale('user-1', 'fr')
    ).rejects.toThrow(/Invalid locale/);
    expect(mockUpsertMetadata).not.toHaveBeenCalled();
  });
});

describe('resolveUserLocale', () => {
  it('returns the stored locale when present', () => {
    expect(resolveUserLocale({ locale: 'pt' })).toBe('pt');
  });

  it('returns the default when metadata is null', () => {
    expect(resolveUserLocale(null)).toBe('en');
  });

  it('returns the default when locale is undefined', () => {
    expect(resolveUserLocale({})).toBe('en');
  });
});
