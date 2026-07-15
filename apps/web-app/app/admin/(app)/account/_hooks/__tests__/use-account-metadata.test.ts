// @vitest-environment jsdom

import { LANGUAGES } from '@legacy/factory/languages';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import enDictionary from '@/app/admin/_i18n/dictionaries/en.json';
import { I18nProvider } from '@/lib/i18n';

// Mock the Eden client — the hook now calls `api.api.account.metadata.put`.
const { apiMock } = vi.hoisted(() => ({
  apiMock: { api: { account: { metadata: { put: vi.fn() } } } }
}));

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

describe('useAccountMetadata', () => {
  beforeEach(() => {
    apiMock.api.account.metadata.put.mockReset();
    apiMock.api.account.metadata.put.mockResolvedValue({
      data: { locale: 'pt' },
      error: null
    });
  });

  it('PUTs the new locale via the Eden client', async () => {
    const { useAccountMetadata } = await import('../use-account-metadata');

    const { result } = renderHook(() => useAccountMetadata(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.updateAccountMetadata({ locale: 'pt' });
    });

    expect(apiMock.api.account.metadata.put).toHaveBeenCalledWith({
      locale: 'pt'
    });
  });

  it('sets the admin locale cookie from the resolved response locale', async () => {
    const { useAccountMetadata } = await import('../use-account-metadata');

    const { result } = renderHook(() => useAccountMetadata(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.updateAccountMetadata({ locale: 'pt' });
    });

    // The web-app locale carry-forward writes the admin cookie client-side.
    expect(document.cookie).toContain('manual:pt');
  });

  it('throws on a server error response', async () => {
    apiMock.api.account.metadata.put.mockResolvedValue({
      data: null,
      error: { value: { error: 'Failed to update account metadata' } }
    });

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
