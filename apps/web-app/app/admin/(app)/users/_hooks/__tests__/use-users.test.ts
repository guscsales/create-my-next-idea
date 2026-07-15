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

// Mock the Eden client — the hook now calls `api.api.users.get`.
const { apiMock } = vi.hoisted(() => ({
  apiMock: { api: { users: { get: vi.fn() } } }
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

const mockResponse = {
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
    apiMock.api.users.get.mockReset();
    apiMock.api.users.get.mockResolvedValue({
      data: mockResponse,
      error: null
    });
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

    expect(result.current.users).toEqual(mockResponse.data);
    expect(result.current.pagination).toEqual(mockResponse.pagination);
    expect(result.current.usersError).toBeNull();
  });

  it('should call the Eden client with the correct query', async () => {
    const { useUsers } = await import('../use-users');

    renderHook(() => useUsers(), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(apiMock.api.users.get).toHaveBeenCalled();
    });

    expect(apiMock.api.users.get).toHaveBeenCalledWith({
      query: expect.objectContaining({
        page: 1,
        pageSize: 20,
        sortBy: 'name',
        sortDirection: 'asc'
      })
    });
  });

  it('should handle fetch errors', async () => {
    apiMock.api.users.get.mockResolvedValue({
      data: null,
      error: { value: { error: 'Server error' } }
    });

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

  it('should include organizationId in the query when provided', async () => {
    const { useUsers } = await import('../use-users');

    renderHook(() => useUsers({ organizationId: 'org-123' }), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(apiMock.api.users.get).toHaveBeenCalled();
    });

    expect(apiMock.api.users.get).toHaveBeenCalledWith({
      query: expect.objectContaining({ organizationId: 'org-123' })
    });
  });

  it('should not include organizationId in the query when not provided', async () => {
    const { useUsers } = await import('../use-users');

    renderHook(() => useUsers(), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(apiMock.api.users.get).toHaveBeenCalled();
    });

    const query = apiMock.api.users.get.mock.calls[0][0].query;
    expect(query).not.toHaveProperty('organizationId');
  });
});
