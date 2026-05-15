import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUpdateUser = vi.fn();
const mockDeleteUser = vi.fn();
const mockGetSession = vi.fn();

vi.mock('@/packages/factory/users/services/user-service', () => ({
  updateUser: (...args: unknown[]) => mockUpdateUser(...args),
  deleteUser: (...args: unknown[]) => mockDeleteUser(...args)
}));

vi.mock('@/packages/plugins/auth/auth-service', () => ({
  getSession: () => mockGetSession()
}));

vi.mock('@/env', () => ({
  env: {}
}));

const { PUT, DELETE } = await import('../route');

function createRequest(url: string, init?: RequestInit) {
  return new NextRequest(new URL(url, 'http://localhost:2609'), init);
}

function createParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('PUT /api/users/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should update a user', async () => {
    const updatedUser = {
      id: 'u1',
      name: 'Updated',
      email: 'updated@example.com'
    };
    mockUpdateUser.mockResolvedValue(updatedUser);

    const response = await PUT(
      createRequest('/api/users/u1', {
        method: 'PUT',
        body: JSON.stringify({
          name: 'Updated',
          email: 'updated@example.com'
        })
      }),
      createParams('u1')
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual(updatedUser);
    expect(mockUpdateUser).toHaveBeenCalledWith('u1', {
      name: 'Updated',
      email: 'updated@example.com',
      image: undefined
    });
  });

  it('should return 409 when email already exists', async () => {
    mockUpdateUser.mockRejectedValue(
      new Error('A user with this email already exists')
    );

    const response = await PUT(
      createRequest('/api/users/u1', {
        method: 'PUT',
        body: JSON.stringify({
          name: 'Test',
          email: 'taken@example.com'
        })
      }),
      createParams('u1')
    );

    expect(response.status).toBe(409);
  });

  it('should return 404 when user not found', async () => {
    mockUpdateUser.mockRejectedValue(new Error('User not found'));

    const response = await PUT(
      createRequest('/api/users/nonexistent', {
        method: 'PUT',
        body: JSON.stringify({ name: 'Test', email: 'test@example.com' })
      }),
      createParams('nonexistent')
    );

    expect(response.status).toBe(404);
  });
});

describe('DELETE /api/users/[id]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'current-user-id' }
    });
  });

  it('should delete a user and return 204', async () => {
    mockDeleteUser.mockResolvedValue(undefined);

    const response = await DELETE(
      createRequest('/api/users/u1', { method: 'DELETE' }),
      createParams('u1')
    );

    expect(response.status).toBe(204);
    expect(mockDeleteUser).toHaveBeenCalledWith('u1');
  });

  it('should return 403 when trying to delete yourself', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: 'current-user-id' }
    });

    const response = await DELETE(
      createRequest('/api/users/current-user-id', { method: 'DELETE' }),
      createParams('current-user-id')
    );

    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.error).toBe('You cannot delete your own user');
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it('should return 404 when user not found', async () => {
    mockDeleteUser.mockRejectedValue(new Error('User not found'));

    const response = await DELETE(
      createRequest('/api/users/nonexistent', { method: 'DELETE' }),
      createParams('nonexistent')
    );

    expect(response.status).toBe(404);
  });
});
