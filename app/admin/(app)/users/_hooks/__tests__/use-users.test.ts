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
      name: 'John Doe',
      email: 'john@example.com',
      emailVerified: false,
      image: null,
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

describe('useUsers', () => {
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

  it('should fetch users and return structured data', async () => {
    const { useUsers } = await import('../use-users');

    const { result } = renderHook(() => useUsers(), {
      wrapper: createWrapper()
    });

    // Initially loading
    expect(result.current.isLoadingUsers).toBe(true);

    await waitFor(() => {
      expect(result.current.isLoadingUsers).toBe(false);
    });

    expect(result.current.users).toEqual(mockFetchResponse.data);
    expect(result.current.pagination).toEqual(mockFetchResponse.pagination);
    expect(result.current.usersError).toBeNull();
  });

  it('should call fetch with correct query string', async () => {
    const { useUsers } = await import('../use-users');

    renderHook(() => useUsers(), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });

    const fetchCall = vi.mocked(fetch).mock.calls[0][0] as string;
    expect(fetchCall).toContain('/api/users');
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

    const { useUsers } = await import('../use-users');

    const { result } = renderHook(() => useUsers(), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(result.current.usersError).toBeDefined();
    });

    expect(result.current.users).toEqual([]);
  });

  it('should expose setParams for updating URL state', async () => {
    const { useUsers } = await import('../use-users');

    const { result } = renderHook(() => useUsers(), {
      wrapper: createWrapper()
    });

    expect(result.current.setParams).toBe(mockSetParams);
    expect(result.current.params).toEqual(mockParams);
  });

  it('should include organizationId in fetch query when provided', async () => {
    const { useUsers } = await import('../use-users');

    renderHook(() => useUsers({ organizationId: 'org-123' }), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });

    const fetchCall = vi.mocked(fetch).mock.calls[0][0] as string;
    expect(fetchCall).toContain('organizationId=org-123');
  });

  it('should not include organizationId in fetch query when not provided', async () => {
    const { useUsers } = await import('../use-users');

    renderHook(() => useUsers(), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(fetch).toHaveBeenCalled();
    });

    const fetchCall = vi.mocked(fetch).mock.calls[0][0] as string;
    expect(fetchCall).not.toContain('organizationId');
  });
});
