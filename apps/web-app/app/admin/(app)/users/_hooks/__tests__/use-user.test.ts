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

// Mock the Eden client. `api.api.users` is both a collection (`.post`) and a
// callable scoping to an id, whose nested resources mirror the backend routes.
const { apiMock, userById } = vi.hoisted(() => {
  const byId = {
    put: vi.fn(),
    delete: vi.fn(),
    active: { put: vi.fn() },
    'resend-verification': { post: vi.fn() },
    organizations: { get: vi.fn(), put: vi.fn() },
    'active-organization': { put: vi.fn() }
  };
  const users = Object.assign(
    vi.fn(() => byId),
    { post: vi.fn() }
  );
  const organizations = { get: vi.fn() };
  return { apiMock: { api: { users, organizations } }, userById: byId };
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
      children
    );
  };
}

beforeEach(() => {
  apiMock.api.users.mockClear();
  apiMock.api.users.post.mockReset().mockResolvedValue({
    data: mockCreatedUser,
    error: null
  });
  apiMock.api.organizations.get.mockReset().mockResolvedValue({
    data: mockAllOrganizations,
    error: null
  });
  userById.put.mockReset().mockResolvedValue({
    data: mockCreatedUser,
    error: null
  });
  userById.delete.mockReset().mockResolvedValue({ data: null, error: null });
  userById.active.put.mockReset().mockResolvedValue({ data: {}, error: null });
  userById['resend-verification'].post
    .mockReset()
    .mockResolvedValue({ data: {}, error: null });
  userById.organizations.get
    .mockReset()
    .mockResolvedValue({ data: mockMemberships, error: null });
  userById.organizations.put
    .mockReset()
    .mockResolvedValue({ data: mockMemberships, error: null });
  userById['active-organization'].put
    .mockReset()
    .mockResolvedValue({ data: null, error: null });
});

describe('useUser', () => {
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

    expect(apiMock.api.users.post).toHaveBeenCalledWith({
      name: 'John Doe',
      email: 'john@example.com'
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

    expect(apiMock.api.users).toHaveBeenCalledWith({ id: 'u1' });
    expect(userById.put).toHaveBeenCalledWith({
      name: 'Updated',
      email: 'updated@example.com'
    });
  });

  it('should delete a user via DELETE', async () => {
    const { useUser } = await import('../use-user');

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.deleteUser('u1');
    });

    expect(apiMock.api.users).toHaveBeenCalledWith({ id: 'u1' });
    expect(userById.delete).toHaveBeenCalled();
  });

  it('should handle create error', async () => {
    apiMock.api.users.post.mockResolvedValue({
      data: null,
      error: { value: { error: 'A user with this email already exists' } }
    });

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

    expect(apiMock.api.users).toHaveBeenCalledWith({ id: 'u1' });
    expect(userById.active.put).toHaveBeenCalledWith({ active: false });
  });

  it('should resend verification via POST', async () => {
    const { useUser } = await import('../use-user');

    const { result } = renderHook(() => useUser(), {
      wrapper: createWrapper()
    });

    await act(async () => {
      await result.current.resendVerification('u1');
    });

    expect(apiMock.api.users).toHaveBeenCalledWith({ id: 'u1' });
    expect(userById['resend-verification'].post).toHaveBeenCalled();
  });

  it('should fetch user organizations when userId is provided', async () => {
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

    expect(apiMock.api.users).toHaveBeenCalledWith({ id: 'u1' });
    expect(userById.organizations.put).toHaveBeenCalledWith({
      organizationIds: ['org1']
    });
  });
});
