// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock nuqs
const mockSetParams = vi.fn();
let mockParams = {
  page: 1,
  pageSize: 20,
  sortBy: 'name' as const,
  sortDirection: 'asc' as const,
  search: ''
};

vi.mock('nuqs', () => ({
  parseAsInteger: {
    withDefault: (v: number) => v
  },
  parseAsString: {
    withDefault: (v: string) => v
  },
  parseAsStringLiteral: () => ({
    withDefault: (v: string) => v
  }),
  useQueryStates: () => [mockParams, mockSetParams]
}));

// Mock fetch
const mockFetchResponse = {
  data: [
    {
      id: '1',
      name: 'Org 1',
      slug: 'org-1',
      logo: null,
      businessDescription: null,
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-01-01T00:00:00Z'
    }
  ],
  pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 }
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(
      QueryClientProvider,
      { client: queryClient },
      children
    );
  };
}

describe('useOrganizations', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockFetchResponse)
      })
    );
    mockParams = {
      page: 1,
      pageSize: 20,
      sortBy: 'name',
      sortDirection: 'asc',
      search: ''
    };
  });

  it('should fetch organizations and return structured data', async () => {
    const { useOrganizations } = await import('../use-organizations');

    const { result } = renderHook(() => useOrganizations(), {
      wrapper: createWrapper()
    });

    // Initially loading
    expect(result.current.isLoadingOrganizations).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoadingOrganizations).toBe(false);
    });

    expect(result.current.organizations).toEqual(mockFetchResponse.data);
    expect(result.current.pagination).toEqual(mockFetchResponse.pagination);
    expect(result.current.organizationsError).toBeNull();
  });

  it('should call fetch with correct query string', async () => {
    const { useOrganizations } = await import('../use-organizations');

    renderHook(() => useOrganizations(), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });

    const fetchCall = vi.mocked(fetch).mock.calls[0][0] as string;
    expect(fetchCall).toContain('/api/organizations');
    expect(fetchCall).toContain('page=1');
    expect(fetchCall).toContain('pageSize=20');
    expect(fetchCall).toContain('sortBy=name');
    expect(fetchCall).toContain('sortDirection=asc');
  });

  it('should handle fetch errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: () => Promise.resolve({ error: 'Server error' })
      })
    );

    const { useOrganizations } = await import('../use-organizations');

    const { result } = renderHook(() => useOrganizations(), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(result.current.organizationsError).toBeDefined();
    });

    expect(result.current.organizations).toEqual([]);
  });

  it('should expose setParams for updating URL state', async () => {
    const { useOrganizations } = await import('../use-organizations');

    const { result } = renderHook(() => useOrganizations(), {
      wrapper: createWrapper()
    });

    expect(result.current.setParams).toBe(mockSetParams);
    expect(result.current.params).toEqual(mockParams);
  });
});
