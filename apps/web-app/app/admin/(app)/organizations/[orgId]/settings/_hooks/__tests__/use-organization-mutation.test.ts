// @vitest-environment jsdom

import { LANGUAGES } from '@repo/contracts/languages';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import enDictionary from '@/app/admin/_i18n/dictionaries/en.json';
import { I18nProvider } from '@/lib/i18n';

// Mock the Eden client — the hook calls `api.api.organizations({ id }).put`.
const { apiMock, orgById } = vi.hoisted(() => {
  const byId = { put: vi.fn() };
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

describe('useOrganizationMutation', () => {
  beforeEach(() => {
    apiMock.api.organizations.mockClear();
    orgById.put.mockReset();
    orgById.put.mockResolvedValue({
      data: { id: 'org-1', name: 'Updated Org', slug: 'updated' },
      error: null
    });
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

    expect(apiMock.api.organizations).toHaveBeenCalledWith({ id: 'org-1' });
    expect(orgById.put).toHaveBeenCalledWith({
      name: 'Updated Org',
      logo: 'https://example.com/logo.png'
    });
  });

  it('should handle update error', async () => {
    orgById.put.mockResolvedValue({
      data: null,
      error: { value: { error: 'Org not found' } }
    });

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
