// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCreatedUser = {
  id: 'u1',
  name: 'John Doe',
  email: 'john@example.com',
  image: null
};

const mockMemberships = [
  {
    memberId: 'm1',
    role: 'member',
    organizationId: 'org1',
    organizationName: 'Org One',
    organizationSlug: 'org-one'
  }
];

const mockAllOrganizations = [
  { id: 'org1', name: 'Org One', slug: 'org-one' },
  { id: 'org2', name: 'Org Two', slug: 'org-two' }
];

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

describe('useUser', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockCreatedUser)
      })
    );
  });

  it('should create a user via POST', async () => {
    const { useUser } = await import('../use-user');

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      const user = await result.current.createUser({
        name: 'John Doe',
        email: 'john@example.com'
      });
      expect(user).toEqual(mockCreatedUser);
    });

    expect(fetch).toHaveBeenCalledWith('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'John Doe', email: 'john@example.com' })
    });
  });

  it('should update a user via PUT', async () => {
    const { useUser } = await import('../use-user');

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.updateUser({
        id: 'u1',
        data: { name: 'Updated', email: 'updated@example.com' }
      });
    });

    expect(fetch).toHaveBeenCalledWith('/api/users/u1', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated', email: 'updated@example.com' })
    });
  });

  it('should delete a user via DELETE', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) })
    );

    const { useUser } = await import('../use-user');

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.deleteUser('u1');
    });

    expect(fetch).toHaveBeenCalledWith('/api/users/u1', {
      method: 'DELETE'
    });
  });

  it('should handle create error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        json: () =>
          Promise.resolve({ error: 'A user with this email already exists' })
      })
    );

    const { useUser } = await import('../use-user');

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await expect(
        result.current.createUser({
          name: 'Dup',
          email: 'dup@example.com'
        })
      ).rejects.toThrow('A user with this email already exists');
    });
  });

  it('should set user active via PUT', async () => {
    const { useUser } = await import('../use-user');

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.setUserActive({ id: 'u1', active: false });
    });

    expect(fetch).toHaveBeenCalledWith('/api/users/u1/active', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: false })
    });
  });

  it('should resend verification via POST', async () => {
    const { useUser } = await import('../use-user');

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.resendVerification('u1');
    });

    expect(fetch).toHaveBeenCalledWith('/api/users/u1/resend-verification', {
      method: 'POST'
    });
  });

  it('should fetch user organizations when userId is provided', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/organizations?all=true')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockAllOrganizations)
          });
        }
        if (url.includes('/organizations')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockMemberships)
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({})
        });
      })
    );

    const { useUser } = await import('../use-user');

    const { result } = renderHook(() => useUser('u1'), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(result.current.isLoadingUserOrganizations).toBe(false);
    });

    expect(result.current.userOrganizations).toEqual(mockMemberships);
  });

  it('should fetch all organizations', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (url.includes('/api/organizations?all=true')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockAllOrganizations)
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([])
        });
      })
    );

    const { useUser } = await import('../use-user');

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper()
    });

    await waitFor(() => {
      expect(result.current.isLoadingAllOrganizations).toBe(false);
    });

    expect(result.current.allOrganizations).toEqual(mockAllOrganizations);
  });

  it('should sync user organizations via PUT', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string, init?: RequestInit) => {
        if (url.includes('/organizations') && init?.method === 'PUT') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(mockMemberships)
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([])
        });
      })
    );

    const { useUser } = await import('../use-user');

    const { result } = renderHook(() => useUser('u1'), {
      wrapper: createWrapper()
    });

    await act(async () => {
      const memberships = await result.current.syncOrganizations({
        userId: 'u1',
        organizationIds: ['org1']
      });
      expect(memberships).toEqual(mockMemberships);
    });

    expect(fetch).toHaveBeenCalledWith('/api/users/u1/organizations', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ organizationIds: ['org1'] })
    });
  });
});
