import { Elysia } from 'elysia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictError, NotFoundError } from '../../../lib/errors';

/**
 * Route-level tests ported from `apps/web-app/app/api/users/**\/__tests__`.
 * Exercised via `app.handle(new Request(...))` against a minimal app that wires
 * the real global error handler + the users module, with the service factory and
 * Better Auth mocked. Assertions preserve the originals — the 400 body is always
 * the FULL Zod issues array; domain errors surface through the shared handler
 * (409 `conflict`, 404 `not_found`, 403 `forbidden`).
 */
const mockService = {
  listUsers: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
  setActive: vi.fn(),
  listUserOrganizations: vi.fn(),
  syncUserOrganizations: vi.fn(),
  setActiveOrganization: vi.fn(),
  resendVerification: vi.fn()
};
const mockGetSession = vi.fn();
const mockSendVerificationEmail = vi.fn();

vi.mock('../factory', () => ({
  getUserService: () => mockService
}));

vi.mock('../../auth/auth', () => ({
  auth: {
    api: {
      getSession: (...args: unknown[]) => mockGetSession(...args),
      sendVerificationEmail: (...args: unknown[]) =>
        mockSendVerificationEmail(...args)
    }
  }
}));

const { usersModule } = await import('../index');
const { errorHandler } = await import('../../../lib/error-handler');

const app = new Elysia().use(errorHandler).use(usersModule);

function req(method: string, path: string, body?: unknown) {
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/users', () => {
  it('lists users with default params', async () => {
    const mockResult = {
      data: [{ id: '1', name: 'John' }],
      pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 }
    };
    mockService.listUsers.mockResolvedValue(mockResult);

    const res = await req('GET', '/api/users');
    const body = await res.json();

    expect(mockService.listUsers).toHaveBeenCalledWith({
      page: 1,
      pageSize: 20,
      sortBy: 'name',
      sortDirection: 'asc',
      search: undefined,
      organizationId: undefined
    });
    expect(body).toEqual(mockResult);
  });

  it('passes query params to listUsers', async () => {
    mockService.listUsers.mockResolvedValue({ data: [], pagination: {} });

    await req(
      'GET',
      '/api/users?page=2&pageSize=10&sortBy=email&sortDirection=desc&search=john&organizationId=org-1'
    );

    expect(mockService.listUsers).toHaveBeenCalledWith({
      page: 2,
      pageSize: 10,
      sortBy: 'email',
      sortDirection: 'desc',
      search: 'john',
      organizationId: 'org-1'
    });
  });
});

describe('POST /api/users', () => {
  it('creates a user and returns 201', async () => {
    const newUser = { id: '1', name: 'Jane', email: 'jane@example.com' };
    mockService.createUser.mockResolvedValue(newUser);

    const res = await req('POST', '/api/users', {
      name: 'Jane',
      email: 'jane@example.com'
    });

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(newUser);
  });

  it('returns 400 with the full issues array when name is missing', async () => {
    const res = await req('POST', '/api/users', { email: 'jane@example.com' });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(body.error[0]).toHaveProperty('message');
    expect(body.error[0]).toHaveProperty('path');
    expect(mockService.createUser).not.toHaveBeenCalled();
  });

  it('returns 400 when email is missing', async () => {
    const res = await req('POST', '/api/users', { name: 'Jane' });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
  });

  it('returns 409 when the email already exists', async () => {
    mockService.createUser.mockRejectedValue(
      new ConflictError('A user with this email already exists')
    );

    const res = await req('POST', '/api/users', {
      name: 'Jane',
      email: 'jane@example.com'
    });

    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('conflict');
  });
});

describe('PUT /api/users/:id', () => {
  it('updates a user', async () => {
    const updatedUser = {
      id: 'u1',
      name: 'Updated',
      email: 'updated@example.com'
    };
    mockService.updateUser.mockResolvedValue(updatedUser);

    const res = await req('PUT', '/api/users/u1', {
      name: 'Updated',
      email: 'updated@example.com'
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(updatedUser);
    expect(mockService.updateUser).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        name: 'Updated',
        email: 'updated@example.com'
      })
    );
  });

  it('returns 409 when the email already exists', async () => {
    mockService.updateUser.mockRejectedValue(
      new ConflictError('A user with this email already exists')
    );

    const res = await req('PUT', '/api/users/u1', {
      name: 'Test',
      email: 'taken@example.com'
    });

    expect(res.status).toBe(409);
  });

  it('returns 404 when the user is not found', async () => {
    mockService.updateUser.mockRejectedValue(
      new NotFoundError('User not found')
    );

    const res = await req('PUT', '/api/users/nonexistent', {
      name: 'Test',
      email: 'test@example.com'
    });

    expect(res.status).toBe(404);
  });

  it('returns 400 when the role is invalid', async () => {
    const res = await req('PUT', '/api/users/u1', { role: 'superadmin' });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(mockService.updateUser).not.toHaveBeenCalled();
  });
});

describe('DELETE /api/users/:id', () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { id: 'current-user-id' } });
  });

  it('deletes a user and returns 204', async () => {
    mockService.deleteUser.mockResolvedValue(undefined);

    const res = await req('DELETE', '/api/users/u1');

    expect(res.status).toBe(204);
    expect(mockService.deleteUser).toHaveBeenCalledWith('u1');
  });

  it('returns 403 when deleting yourself', async () => {
    const res = await req('DELETE', '/api/users/current-user-id');

    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('forbidden');
    expect(mockService.deleteUser).not.toHaveBeenCalled();
  });

  it('proceeds when there is no session', async () => {
    mockGetSession.mockResolvedValue(null);
    mockService.deleteUser.mockResolvedValue(undefined);

    const res = await req('DELETE', '/api/users/u1');

    expect(res.status).toBe(204);
    expect(mockService.deleteUser).toHaveBeenCalledWith('u1');
  });

  it('returns 404 when the user is not found', async () => {
    mockService.deleteUser.mockRejectedValue(
      new NotFoundError('User not found')
    );

    const res = await req('DELETE', '/api/users/nonexistent');

    expect(res.status).toBe(404);
  });
});

describe('GET /api/users/:id/organizations', () => {
  it('returns the memberships', async () => {
    const memberships = [{ memberId: 'm1', organizationId: 'o1' }];
    mockService.listUserOrganizations.mockResolvedValue(memberships);

    const res = await req('GET', '/api/users/u1/organizations');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(memberships);
    expect(mockService.listUserOrganizations).toHaveBeenCalledWith('u1');
  });
});

describe('PUT /api/users/:id/organizations', () => {
  it('syncs the memberships', async () => {
    const memberships = [{ memberId: 'm1', organizationId: 'o1' }];
    mockService.syncUserOrganizations.mockResolvedValue(memberships);

    const res = await req('PUT', '/api/users/u1/organizations', {
      organizationIds: ['o1']
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(memberships);
    expect(mockService.syncUserOrganizations).toHaveBeenCalledWith('u1', [
      'o1'
    ]);
  });

  it('returns 400 when organizationIds is missing', async () => {
    const res = await req('PUT', '/api/users/u1/organizations', {});

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(body.error[0]).toHaveProperty('path');
    expect(mockService.syncUserOrganizations).not.toHaveBeenCalled();
  });

  it('returns 400 when organizationIds has the wrong type', async () => {
    const res = await req('PUT', '/api/users/u1/organizations', {
      organizationIds: 'o1'
    });

    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
  });

  it('returns 404 when the user is not found', async () => {
    mockService.syncUserOrganizations.mockRejectedValue(
      new NotFoundError('User not found')
    );

    const res = await req('PUT', '/api/users/missing/organizations', {
      organizationIds: []
    });

    expect(res.status).toBe(404);
  });
});

describe('PUT /api/users/:id/active-organization', () => {
  it('sets the active organization and returns 204', async () => {
    mockService.setActiveOrganization.mockResolvedValue(undefined);

    const res = await req('PUT', '/api/users/u1/active-organization', {
      organizationId: 'org-1'
    });

    expect(res.status).toBe(204);
    expect(mockService.setActiveOrganization).toHaveBeenCalledWith(
      'u1',
      'org-1'
    );
  });

  it('accepts null to clear the active organization', async () => {
    mockService.setActiveOrganization.mockResolvedValue(undefined);

    const res = await req('PUT', '/api/users/u1/active-organization', {
      organizationId: null
    });

    expect(res.status).toBe(204);
    expect(mockService.setActiveOrganization).toHaveBeenCalledWith('u1', null);
  });

  it('returns 400 with the full issues array when organizationId is missing', async () => {
    const res = await req('PUT', '/api/users/u1/active-organization', {});

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(body.error[0]).toHaveProperty('message');
    expect(body.error[0]).toHaveProperty('path');
    expect(mockService.setActiveOrganization).not.toHaveBeenCalled();
  });

  it('returns 400 when organizationId has the wrong type', async () => {
    const res = await req('PUT', '/api/users/u1/active-organization', {
      organizationId: 42
    });

    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
  });

  it('returns 400 when organizationId is an empty string', async () => {
    const res = await req('PUT', '/api/users/u1/active-organization', {
      organizationId: ''
    });

    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
  });

  it('returns 409 when the user is not a member of the target org', async () => {
    mockService.setActiveOrganization.mockRejectedValue(
      new ConflictError('User u1 is not a member of organization org-1')
    );

    const res = await req('PUT', '/api/users/u1/active-organization', {
      organizationId: 'org-1'
    });

    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('conflict');
  });

  it('returns 404 when the user is not found', async () => {
    mockService.setActiveOrganization.mockRejectedValue(
      new NotFoundError('User not found')
    );

    const res = await req('PUT', '/api/users/missing/active-organization', {
      organizationId: null
    });

    expect(res.status).toBe(404);
  });
});

describe('PUT /api/users/:id/active', () => {
  beforeEach(() => {
    mockGetSession.mockResolvedValue({ user: { id: 'current-user-id' } });
  });

  it('deactivates a user', async () => {
    mockService.setActive.mockResolvedValue({
      id: 'u1',
      name: 'John',
      active: false
    });

    const res = await req('PUT', '/api/users/u1/active', { active: false });

    expect(res.status).toBe(200);
    expect((await res.json()).active).toBe(false);
    expect(mockService.setActive).toHaveBeenCalledWith('u1', false);
  });

  it('activates a user', async () => {
    mockService.setActive.mockResolvedValue({
      id: 'u1',
      name: 'John',
      active: true
    });

    const res = await req('PUT', '/api/users/u1/active', { active: true });

    expect(res.status).toBe(200);
    expect((await res.json()).active).toBe(true);
  });

  it('returns 403 when deactivating yourself', async () => {
    const res = await req('PUT', '/api/users/current-user-id/active', {
      active: false
    });

    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('forbidden');
    expect(mockService.setActive).not.toHaveBeenCalled();
  });

  it('returns 400 when active is not a boolean', async () => {
    const res = await req('PUT', '/api/users/u1/active', { active: 'yes' });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(body.error[0]).toHaveProperty('message');
  });

  it('returns 404 when the user is not found', async () => {
    mockService.setActive.mockRejectedValue(
      new NotFoundError('User not found')
    );

    const res = await req('PUT', '/api/users/nonexistent/active', {
      active: false
    });

    expect(res.status).toBe(404);
  });
});

describe('POST /api/users/:id/resend-verification', () => {
  it('sends the verification email for an unverified user', async () => {
    mockService.resendVerification.mockResolvedValue({
      email: 'john@example.com',
      emailVerified: false
    });
    mockSendVerificationEmail.mockResolvedValue(undefined);

    const res = await req('POST', '/api/users/u1/resend-verification');

    expect(res.status).toBe(200);
    expect((await res.json()).success).toBe(true);
    expect(mockSendVerificationEmail).toHaveBeenCalledWith({
      body: { email: 'john@example.com' }
    });
  });

  it('returns 404 when the user is not found', async () => {
    mockService.resendVerification.mockRejectedValue(
      new NotFoundError('User not found')
    );

    const res = await req('POST', '/api/users/nonexistent/resend-verification');

    expect(res.status).toBe(404);
  });

  it('returns 400 when the email is already verified', async () => {
    mockService.resendVerification.mockResolvedValue({
      email: 'john@example.com',
      emailVerified: true
    });

    const res = await req('POST', '/api/users/u1/resend-verification');

    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Email is already verified');
    expect(mockSendVerificationEmail).not.toHaveBeenCalled();
  });
});
