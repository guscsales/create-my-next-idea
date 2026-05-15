import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockSetUserActiveOrganization = vi.fn();

class MockUserNotAMemberOfOrganizationError extends Error {
  constructor(userId: string, organizationId: string) {
    super(`User ${userId} is not a member of organization ${organizationId}`);
    this.name = 'UserNotAMemberOfOrganizationError';
  }
}

vi.mock('@/packages/factory/users/services/user-organization-service', () => ({
  setUserActiveOrganization: (...args: unknown[]) =>
    mockSetUserActiveOrganization(...args),
  UserNotAMemberOfOrganizationError: MockUserNotAMemberOfOrganizationError
}));

vi.mock('@/env', () => ({
  env: {}
}));

const { PUT } = await import('../route');

function createRequest(url: string, init?: RequestInit) {
  return new NextRequest(new URL(url, 'http://localhost:2609'), init);
}

function createParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe('PUT /api/users/[id]/active-organization', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sets the active organization and returns 204', async () => {
    mockSetUserActiveOrganization.mockResolvedValue(undefined);

    const response = await PUT(
      createRequest('/api/users/u1/active-organization', {
        method: 'PUT',
        body: JSON.stringify({ organizationId: 'org-1' })
      }),
      createParams('u1')
    );

    expect(response.status).toBe(204);
    expect(mockSetUserActiveOrganization).toHaveBeenCalledWith('u1', 'org-1');
  });

  it('accepts null to clear the active organization', async () => {
    mockSetUserActiveOrganization.mockResolvedValue(undefined);

    const response = await PUT(
      createRequest('/api/users/u1/active-organization', {
        method: 'PUT',
        body: JSON.stringify({ organizationId: null })
      }),
      createParams('u1')
    );

    expect(response.status).toBe(204);
    expect(mockSetUserActiveOrganization).toHaveBeenCalledWith('u1', null);
  });

  it('returns 400 with full Zod issues array when organizationId is missing', async () => {
    const response = await PUT(
      createRequest('/api/users/u1/active-organization', {
        method: 'PUT',
        body: JSON.stringify({})
      }),
      createParams('u1')
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(body.error[0]).toHaveProperty('message');
    expect(body.error[0]).toHaveProperty('path');
    expect(mockSetUserActiveOrganization).not.toHaveBeenCalled();
  });

  it('returns 400 when organizationId has wrong type', async () => {
    const response = await PUT(
      createRequest('/api/users/u1/active-organization', {
        method: 'PUT',
        body: JSON.stringify({ organizationId: 42 })
      }),
      createParams('u1')
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(Array.isArray(body.error)).toBe(true);
  });

  it('returns 400 when organizationId is an empty string', async () => {
    const response = await PUT(
      createRequest('/api/users/u1/active-organization', {
        method: 'PUT',
        body: JSON.stringify({ organizationId: '' })
      }),
      createParams('u1')
    );

    expect(response.status).toBe(400);
    const body = await response.json();
    expect(Array.isArray(body.error)).toBe(true);
  });

  it('returns 409 when user is not a member of the target organization', async () => {
    mockSetUserActiveOrganization.mockRejectedValue(
      new MockUserNotAMemberOfOrganizationError('u1', 'org-1')
    );

    const response = await PUT(
      createRequest('/api/users/u1/active-organization', {
        method: 'PUT',
        body: JSON.stringify({ organizationId: 'org-1' })
      }),
      createParams('u1')
    );

    expect(response.status).toBe(409);
    const body = await response.json();
    expect(body.error).toContain('not a member');
  });

  it('returns 404 when the user is not found', async () => {
    mockSetUserActiveOrganization.mockRejectedValue(
      new Error('User not found')
    );

    const response = await PUT(
      createRequest('/api/users/missing/active-organization', {
        method: 'PUT',
        body: JSON.stringify({ organizationId: null })
      }),
      createParams('missing')
    );

    expect(response.status).toBe(404);
  });
});
