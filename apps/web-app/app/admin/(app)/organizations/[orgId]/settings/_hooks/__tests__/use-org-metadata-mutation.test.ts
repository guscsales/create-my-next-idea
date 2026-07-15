// @vitest-environment jsdom

import { LANGUAGES } from '@legacy/factory/languages';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import enDictionary from '@/app/admin/_i18n/dictionaries/en.json';
import { I18nProvider } from '@/lib/i18n';

// Mock the Eden client — the hook calls
// `api.api.organizations({ id }).metadata.put`.
const { apiMock, orgById } = vi.hoisted(() => {
  const byId = { metadata: { put: vi.fn() } };
  const organizations = vi.fn(() => byId);
  return { apiMock: { api: { organizations } }, orgById: byId };
});

vi.mock('@/lib/api', () => ({
  api: apiMock,
  edenErrorMessage: (
    error: { value?: { error?: unknown } } | null,
    fallback: string
  ) => {
    const message = error?.value?.error;
    return typeof message === 'string' ? message : fallback;
  }
}));

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(I18nProvider, {
        locale: 'en',
        descriptor: LANGUAGES.en,
        dictionary: enDictionary as Record<string, string>,
        children
      })
    );
  };
}

describe('useOrgMetadataMutation', () => {
  beforeEach(() => {
    apiMock.api.organizations.mockClear();
    orgById.metadata.put.mockReset();
    orgById.metadata.put.mockResolvedValue({
      data: { niche: 'technology_saas' },
      error: null
    });
  });

  it('should update metadata via PUT with entries', async () => {
    const { useOrgMetadataMutation } = await import(
      '../use-org-metadata-mutation'
    );

    const { result } = renderHook(() => useOrgMetadataMutation('org-1'), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.updateMetadata({
        niche: 'technology_saas',
        recraftStyle: 'Photorealism'
      });
    });

    expect(apiMock.api.organizations).toHaveBeenCalledWith({ id: 'org-1' });
    expect(orgById.metadata.put).toHaveBeenCalledWith({
      entries: {
        niche: 'technology_saas',
        recraftStyle: 'Photorealism'
      }
    });
  });

  it('should handle metadata update error', async () => {
    orgById.metadata.put.mockResolvedValue({
      data: null,
      error: { value: { error: 'Invalid metadata' } }
    });

    const { useOrgMetadataMutation } = await import(
      '../use-org-metadata-mutation'
    );

    const { result } = renderHook(() => useOrgMetadataMutation('org-1'), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await expect(
        result.current.updateMetadata({ niche: '' })
      ).rejects.toThrow('Invalid metadata');
    });
  });
});
