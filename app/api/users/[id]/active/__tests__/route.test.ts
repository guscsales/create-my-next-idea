import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockSetUserActive = vi.fn();
const mockGetSession = vi.fn();

vi.mock('@/packages/factory/users/services/user-service', () => ({
  setUserActive: (...args: unknown[]) => mockSetUserActive(...args)
}));

vi.mock('@/packages/plugins/auth/auth-service', () => ({
  getSession: () => mockGetSession()
}));

vi.mock('@/env', () => ({
  env: {}
}));

const { PUT } = await import('../route');

function createRequest(url: string, init?: Parameters<typeof NextRequest>[1]) {
  return new NextRequest(new URL(url, 'http://localhost:2609'), init);
}

function createParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('PUT /api/users/[id]/active', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSession.mockResolvedValue({
      user: { id: 'current-user-id' }
    });
  });

  it('should deactivate a user', async () => {
    const user = { id: 'u1', name: 'John', active: false };
    mockSetUserActive.mockResolvedValue(user);

    const response = await PUT(
      createRequest('/api/users/u1/active', {
        method: 'PUT',
        body: JSON.stringify({ active: false })
      }),
      createParams('u1')
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.active).toBe(false);
    expect(mockSetUserActive).toHaveBeenCalledWith('u1', false);
  });

  it('should activate a user', async () => {
    const user = { id: 'u1', name: 'John', active: true };
    mockSetUserActive.mockResolvedValue(user);

    const response = await PUT(
      createRequest('/api/users/u1/active', {
        method: 'PUT',
        body: JSON.stringify({ active: true })
      }),
      createParams('u1')
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.active).toBe(true);
  });

  it('should return 403 when trying to deactivate yourself', async () => {
    const response = await PUT(
      createRequest('/api/users/current-user-id/active', {
        method: 'PUT',
        body: JSON.stringify({ active: false })
      }),
      createParams('current-user-id')
    );

    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.error).toBe('You cannot deactivate your own user');
    expect(mockSetUserActive).not.toHaveBeenCalled();
  });

  it('should return 400 when active is not a boolean', async () => {
    const response = await PUT(
      createRequest('/api/users/u1/active', {
        method: 'PUT',
        body: JSON.stringify({ active: 'yes' })
      }),
      createParams('u1')
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBeInstanceOf(Array);
    expect(body.error[0]).toHaveProperty('message');
  });

  it('should return 404 when user not found', async () => {
    mockSetUserActive.mockRejectedValue(new Error('User not found'));

    const response = await PUT(
      createRequest('/api/users/nonexistent/active', {
        method: 'PUT',
        body: JSON.stringify({ active: false })
      }),
      createParams('nonexistent')
    );

    expect(response.status).toBe(404);
  });
});
