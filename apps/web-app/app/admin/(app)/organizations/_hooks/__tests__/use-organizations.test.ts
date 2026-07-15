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

// Mock the Eden client — the hook now calls `api.api.organizations.get`.
const { apiMock } = vi.hoisted(() => ({
  apiMock: { api: { organizations: { get: vi.fn() } } }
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
    apiMock.api.organizations.get.mockReset();
    apiMock.api.organizations.get.mockResolvedValue({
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

    expect(result.current.organizations).toEqual(mockResponse.data);
    expect(result.current.pagination).toEqual(mockResponse.pagination);
    expect(result.current.organizationsError).toBeNull();
  });

  it('should call the Eden client with the correct query', async () => {
    const { useOrganizations } = await import('../use-organizations');

    renderHook(() => useOrganizations(), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(apiMock.api.organizations.get).toHaveBeenCalled();
    });

    expect(apiMock.api.organizations.get).toHaveBeenCalledWith({
      query: expect.objectContaining({
        page: 1,
        pageSize: 20,
        sortBy: 'name',
        sortDirection: 'asc'
      })
    });
  });

  it('should handle fetch errors', async () => {
    apiMock.api.organizations.get.mockResolvedValue({
      data: null,
      error: { value: { error: 'Server error' } }
    });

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
