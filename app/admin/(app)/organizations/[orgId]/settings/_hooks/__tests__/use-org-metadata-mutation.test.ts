// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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

import enDictionary from '@/app/admin/_i18n/dictionaries/en.json';
import { LANGUAGES } from '@/packages/factory/languages';
import { I18nProvider } from '@/packages/plugins/i18n';

describe('useOrgMetadataMutation', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ niche: 'technology_saas' })
      })
    );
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

    const [url, options] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('/api/organizations/org-1/metadata');
    expect(options?.method).toBe('PUT');
    expect(JSON.parse(options?.body as string)).toEqual({
      entries: {
        niche: 'technology_saas',
        recraftStyle: 'Photorealism'
      }
    });
  });

  it('should handle metadata update error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: 'Invalid metadata' })
      })
    );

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
