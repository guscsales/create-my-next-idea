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

describe('useOrganizationMutation', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({ id: 'org-1', name: 'Updated Org', slug: 'updated' })
      })
    );
  });

  it('should update an organization via PUT', async () => {
    const { useOrganizationMutation } = await import(
      '../use-organization-mutation'
    );

    const { result } = renderHook(() => useOrganizationMutation('org-1'), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.updateOrganization({
        name: 'Updated Org',
        logo: 'https://example.com/logo.png'
      });
    });

    const [url, options] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('/api/organizations/org-1');
    expect(options?.method).toBe('PUT');
    expect(JSON.parse(options?.body as string)).toEqual({
      name: 'Updated Org',
      logo: 'https://example.com/logo.png'
    });
  });

  it('should handle update error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: 'Org not found' })
      })
    );

    const { useOrganizationMutation } = await import(
      '../use-organization-mutation'
    );

    const { result } = renderHook(() => useOrganizationMutation('org-1'), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await expect(
        result.current.updateOrganization({ name: 'Test' })
      ).rejects.toThrow('Org not found');
    });
  });
});
