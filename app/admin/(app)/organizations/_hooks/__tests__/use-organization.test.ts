// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import enDictionary from '@/app/admin/_i18n/dictionaries/en.json';
import { LANGUAGES } from '@/packages/factory/languages';
import { I18nProvider } from '@/packages/plugins/i18n';

const mockCreatedOrg = {
  id: 'org1',
  name: 'Test Org',
  slug: 'test-org'
};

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

describe('useOrganization', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockCreatedOrg)
      })
    );
  });

  it('should create an organization via POST', async () => {
    const { useOrganization } = await import('../use-organization');

    const { result } = renderHook(() => useOrganization(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      const org = await result.current.createOrganization({
        name: 'Test Org',
        slug: 'test-org'
      });
      expect(org).toEqual(mockCreatedOrg);
    });

    expect(fetch).toHaveBeenCalledWith('/api/organizations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test Org', slug: 'test-org' })
    });
  });

  it('should update an organization via PUT', async () => {
    const { useOrganization } = await import('../use-organization');

    const { result } = renderHook(() => useOrganization(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.updateOrganization({
        id: 'org1',
        data: { name: 'Updated Org', slug: 'updated-org' }
      });
    });

    expect(fetch).toHaveBeenCalledWith('/api/organizations/org1', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated Org', slug: 'updated-org' })
    });
  });

  it('should delete an organization via DELETE', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })
    );

    const { useOrganization } = await import('../use-organization');

    const { result } = renderHook(() => useOrganization(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.deleteOrganization('org1');
    });

    expect(fetch).toHaveBeenCalledWith('/api/organizations/org1', {
      method: 'DELETE'
    });
  });

  it('should handle create error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: () =>
          Promise.resolve({ error: 'Organization slug already exists' })
      })
    );

    const { useOrganization } = await import('../use-organization');

    const { result } = renderHook(() => useOrganization(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await expect(
        result.current.createOrganization({
          name: 'Dup',
          slug: 'dup'
        })
      ).rejects.toThrow('Organization slug already exists');
    });
  });

  it('should handle update error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: 'Failed to update organization' })
      })
    );

    const { useOrganization } = await import('../use-organization');

    const { result } = renderHook(() => useOrganization(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await expect(
        result.current.updateOrganization({
          id: 'org1',
          data: { name: 'Test', slug: 'test' }
        })
      ).rejects.toThrow('Failed to update organization');
    });
  });

  it('should handle delete error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: 'Failed to delete organization' })
      })
    );

    const { useOrganization } = await import('../use-organization');

    const { result } = renderHook(() => useOrganization(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await expect(result.current.deleteOrganization('org1')).rejects.toThrow(
        'Failed to delete organization'
      );
    });
  });
});
