// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import enDictionary from '@/app/admin/_i18n/dictionaries/en.json';
import { LANGUAGES } from '@/packages/factory/languages';
import { I18nProvider } from '@/packages/plugins/i18n';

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

describe('useAccountMetadata', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ locale: 'pt' })
      })
    );
  });

  it('PUTs the new locale to /api/account/metadata', async () => {
    const { useAccountMetadata } = await import('../use-account-metadata');

    const { result } = renderHook(() => useAccountMetadata(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.updateAccountMetadata({ locale: 'pt' });
    });

    const [url, options] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('/api/account/metadata');
    expect(options?.method).toBe('PUT');
    expect(JSON.parse(options?.body as string)).toEqual({ locale: 'pt' });
  });

  it('throws on a server error response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: () =>
          Promise.resolve({ error: 'Failed to update account metadata' })
      })
    );

    const { useAccountMetadata } = await import('../use-account-metadata');

    const { result } = renderHook(() => useAccountMetadata(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await expect(
        result.current.updateAccountMetadata({ locale: 'en' })
      ).rejects.toThrow('Failed to update account metadata');
    });
  });
});
