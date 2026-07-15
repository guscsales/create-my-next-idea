// @vitest-environment jsdom

import { LANGUAGES } from '@repo/contracts/languages';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import enDictionary from '@/app/admin/_i18n/dictionaries/en.json';
import { I18nProvider } from '@/lib/i18n';

const mockCreatedOrg = {
  id: 'org1',
  name: 'Test Org',
  slug: 'test-org'
};

// Mock the Eden client. `api.api.organizations` is BOTH a collection object
// (`.post`) and a callable that scopes to an id (`(...).get/.put/.delete`).
const { apiMock, orgById } = vi.hoisted(() => {
  const byId = {
    get: vi.fn(),
    put: vi.fn(),
    delete: vi.fn()
  };
  const organizations = Object.assign(
    vi.fn(() => byId),
    { post: vi.fn() }
  );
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

describe('useOrganization', () => {
  beforeEach(() => {
    apiMock.api.organizations.mockClear();
    apiMock.api.organizations.post.mockReset();
    orgById.get.mockReset();
    orgById.put.mockReset();
    orgById.delete.mockReset();
    apiMock.api.organizations.post.mockResolvedValue({
      data: mockCreatedOrg,
      error: null
    });
    orgById.get.mockResolvedValue({ data: mockCreatedOrg, error: null });
    orgById.put.mockResolvedValue({ data: mockCreatedOrg, error: null });
    orgById.delete.mockResolvedValue({ data: null, error: null });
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

    expect(apiMock.api.organizations.post).toHaveBeenCalledWith({
      name: 'Test Org',
      slug: 'test-org'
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

    expect(apiMock.api.organizations).toHaveBeenCalledWith({ id: 'org1' });
    expect(orgById.put).toHaveBeenCalledWith({
      name: 'Updated Org',
      slug: 'updated-org'
    });
  });

  it('should delete an organization via DELETE', async () => {
    const { useOrganization } = await import('../use-organization');

    const { result } = renderHook(() => useOrganization(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.deleteOrganization('org1');
    });

    expect(apiMock.api.organizations).toHaveBeenCalledWith({ id: 'org1' });
    expect(orgById.delete).toHaveBeenCalled();
  });

  it('should handle create error', async () => {
    apiMock.api.organizations.post.mockResolvedValue({
      data: null,
      error: { value: { error: 'Organization slug already exists' } }
    });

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
    orgById.put.mockResolvedValue({
      data: null,
      error: { value: { error: 'Failed to update organization' } }
    });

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
    orgById.delete.mockResolvedValue({
      data: null,
      error: { value: { error: 'Failed to delete organization' } }
    });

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
