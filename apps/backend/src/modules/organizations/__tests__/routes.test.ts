import { Elysia } from 'elysia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictError, NotFoundError } from '../../../lib/errors';

/**
 * Route-level tests for the Organizations module, exercised via
 * `app.handle(new Request(...))` against a minimal app that wires the real
 * global error handler + the module, with the service factory and Better Auth
 * mocked. Assertions preserve the port contract — the 400 body is always the
 * FULL Zod issues array; domain errors surface through the shared handler (409
 * `conflict`, 404 `not_found`, 401 `unauthorized`). GET `/:id` never returns the
 * private `apiKey` (credentials-vs-integrations invariant).
 */
const mockService = {
  listOrganizations: vi.fn(),
  listAllOrganizations: vi.fn(),
  createOrganization: vi.fn(),
  getOrganizationById: vi.fn(),
  getOrganizationByApiKey: vi.fn(),
  getOrganizationMetadata: vi.fn(),
  updateOrganization: vi.fn(),
  deleteOrganization: vi.fn(),
  regenerateApiKey: vi.fn(),
  listOrganizationMembers: vi.fn(),
  upsertOrganizationMetadata: vi.fn()
};
const mockGetSession = vi.fn();

vi.mock('../factory', () => ({
  getOrganizationService: () => mockService
}));

vi.mock('../../auth/auth', () => ({
  auth: {
    api: {
      getSession: (...args: unknown[]) => mockGetSession(...args)
    }
  }
}));

const { organizationsModule } = await import('../index');
const { errorHandler } = await import('../../../lib/error-handler');

const app = new Elysia().use(errorHandler).use(organizationsModule);

function req(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {}
) {
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body)
    })
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetSession.mockResolvedValue(null);
});

describe('GET /api/organizations', () => {
  it('lists organizations with default params', async () => {
    const mockResult = {
      data: [{ id: '1', name: 'Org', slug: 'org' }],
      pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 }
    };
    mockService.listOrganizations.mockResolvedValue(mockResult);

    const res = await req('GET', '/api/organizations');
    const body = await res.json();

    expect(mockService.listOrganizations).toHaveBeenCalledWith({
      page: 1,
      pageSize: 20,
      sortBy: 'name',
      sortDirection: 'asc',
      search: undefined
    });
    expect(body).toEqual(mockResult);
  });

  it('passes query params to listOrganizations', async () => {
    mockService.listOrganizations.mockResolvedValue({
      data: [],
      pagination: {}
    });

    await req(
      'GET',
      '/api/organizations?page=2&pageSize=10&sortBy=slug&sortDirection=desc&search=acme'
    );

    expect(mockService.listOrganizations).toHaveBeenCalledWith({
      page: 2,
      pageSize: 10,
      sortBy: 'slug',
      sortDirection: 'desc',
      search: 'acme'
    });
  });

  it('returns all organizations (id/name/slug) when all=true', async () => {
    const all = [{ id: '1', name: 'Org', slug: 'org' }];
    mockService.listAllOrganizations.mockResolvedValue(all);

    const res = await req('GET', '/api/organizations?all=true');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(all);
    expect(mockService.listAllOrganizations).toHaveBeenCalledTimes(1);
    expect(mockService.listOrganizations).not.toHaveBeenCalled();
  });
});

describe('POST /api/organizations', () => {
  it('creates an organization and returns 201', async () => {
    const org = { id: '1', name: 'Acme', slug: 'acme' };
    mockService.createOrganization.mockResolvedValue(org);

    const res = await req('POST', '/api/organizations', {
      name: 'Acme',
      slug: 'acme'
    });

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(org);
  });

  it('returns 400 with the full issues array when name is missing', async () => {
    const res = await req('POST', '/api/organizations', { slug: 'acme' });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(body.error[0]).toHaveProperty('message');
    expect(body.error[0]).toHaveProperty('path');
    expect(mockService.createOrganization).not.toHaveBeenCalled();
  });

  it('returns 400 when slug violates the pattern', async () => {
    const res = await req('POST', '/api/organizations', {
      name: 'Acme',
      slug: 'Not A Slug'
    });

    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
    expect(mockService.createOrganization).not.toHaveBeenCalled();
  });

  it('returns 409 when the slug already exists', async () => {
    mockService.createOrganization.mockRejectedValue(
      new ConflictError('An organization with this slug already exists')
    );

    const res = await req('POST', '/api/organizations', {
      name: 'Acme',
      slug: 'acme'
    });

    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('conflict');
  });
});

describe('GET /api/organizations/:id', () => {
  const org = {
    id: 'org-1',
    name: 'Acme',
    slug: 'acme',
    apiKey: 'cmni_secret',
    logo: null
  };

  it('returns the org + metadata and NEVER exposes the apiKey (session auth)', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'u1' } });
    mockService.getOrganizationById.mockResolvedValue(org);
    mockService.getOrganizationMetadata.mockResolvedValue({ theme: 'dark' });

    const res = await req('GET', '/api/organizations/org-1');
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.id).toBe('org-1');
    expect(body.metadata).toEqual({ theme: 'dark' });
    expect(body).not.toHaveProperty('apiKey');
    expect(body).not.toHaveProperty('credentials');
    expect(JSON.stringify(body)).not.toContain('cmni_secret');
  });

  it('returns 401 when there is no session and no api key', async () => {
    const res = await req('GET', '/api/organizations/org-1');

    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe('unauthorized');
    expect(mockService.getOrganizationById).not.toHaveBeenCalled();
  });

  it('authorizes via a matching x-api-key header', async () => {
    mockGetSession.mockResolvedValue(null);
    mockService.getOrganizationByApiKey.mockResolvedValue({ id: 'org-1' });
    mockService.getOrganizationById.mockResolvedValue(org);
    mockService.getOrganizationMetadata.mockResolvedValue({});

    const res = await req('GET', '/api/organizations/org-1', undefined, {
      'x-api-key': 'cmni_secret'
    });

    expect(res.status).toBe(200);
    expect(mockService.getOrganizationByApiKey).toHaveBeenCalledWith(
      'cmni_secret'
    );
  });

  it('returns 401 when the api key belongs to another org', async () => {
    mockGetSession.mockResolvedValue(null);
    mockService.getOrganizationByApiKey.mockResolvedValue({ id: 'other-org' });

    const res = await req('GET', '/api/organizations/org-1', undefined, {
      'x-api-key': 'cmni_other'
    });

    expect(res.status).toBe(401);
    expect(mockService.getOrganizationById).not.toHaveBeenCalled();
  });

  it('returns 404 when the organization is not found', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'u1' } });
    mockService.getOrganizationById.mockResolvedValue(null);
    mockService.getOrganizationMetadata.mockResolvedValue({});

    const res = await req('GET', '/api/organizations/missing');

    expect(res.status).toBe(404);
    expect((await res.json()).error).toBe('not_found');
  });
});

describe('PUT /api/organizations/:id', () => {
  it('updates an organization', async () => {
    const updated = { id: 'org-1', name: 'Renamed', slug: 'acme' };
    mockService.updateOrganization.mockResolvedValue(updated);

    const res = await req('PUT', '/api/organizations/org-1', {
      name: 'Renamed'
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(updated);
    expect(mockService.updateOrganization).toHaveBeenCalledWith(
      'org-1',
      expect.objectContaining({ name: 'Renamed' })
    );
  });

  it('returns 400 when slug violates the pattern', async () => {
    const res = await req('PUT', '/api/organizations/org-1', {
      slug: 'Bad Slug'
    });

    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
    expect(mockService.updateOrganization).not.toHaveBeenCalled();
  });

  it('returns 409 when the slug already exists', async () => {
    mockService.updateOrganization.mockRejectedValue(
      new ConflictError('An organization with this slug already exists')
    );

    const res = await req('PUT', '/api/organizations/org-1', { slug: 'taken' });

    expect(res.status).toBe(409);
  });

  it('returns 404 when the organization is not found', async () => {
    mockService.updateOrganization.mockRejectedValue(
      new NotFoundError('Organization not found')
    );

    const res = await req('PUT', '/api/organizations/missing', {
      name: 'X'
    });

    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/organizations/:id', () => {
  it('deletes an organization and returns 204', async () => {
    mockService.deleteOrganization.mockResolvedValue(undefined);

    const res = await req('DELETE', '/api/organizations/org-1');

    expect(res.status).toBe(204);
    expect(mockService.deleteOrganization).toHaveBeenCalledWith('org-1');
  });

  it('returns 404 when the organization is not found', async () => {
    mockService.deleteOrganization.mockRejectedValue(
      new NotFoundError('Organization not found')
    );

    const res = await req('DELETE', '/api/organizations/missing');

    expect(res.status).toBe(404);
  });
});

describe('GET /api/organizations/:id/limits', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await req('GET', '/api/organizations/org-1/limits');

    expect(res.status).toBe(401);
  });

  it('returns an empty object when authenticated', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'u1' } });

    const res = await req('GET', '/api/organizations/org-1/limits');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({});
  });
});

describe('POST /api/organizations/:id/public-key', () => {
  it('returns 401 without a session', async () => {
    const res = await req('POST', '/api/organizations/org-1/public-key');

    expect(res.status).toBe(401);
    expect(mockService.regenerateApiKey).not.toHaveBeenCalled();
  });

  it('regenerates the api key for an authenticated session', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'u1' } });
    mockService.regenerateApiKey.mockResolvedValue({ apiKey: 'cmni_new' });

    const res = await req('POST', '/api/organizations/org-1/public-key');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ apiKey: 'cmni_new' });
    expect(mockService.regenerateApiKey).toHaveBeenCalledWith('org-1');
  });

  it('returns 404 when the organization is not found', async () => {
    mockGetSession.mockResolvedValue({ user: { id: 'u1' } });
    mockService.regenerateApiKey.mockRejectedValue(
      new NotFoundError('Organization not found')
    );

    const res = await req('POST', '/api/organizations/missing/public-key');

    expect(res.status).toBe(404);
  });
});

describe('GET /api/organizations/:id/users', () => {
  it('returns the organization members', async () => {
    const members = [{ memberId: 'm1', userId: 'u1', role: 'owner' }];
    mockService.listOrganizationMembers.mockResolvedValue(members);

    const res = await req('GET', '/api/organizations/org-1/users');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(members);
    expect(mockService.listOrganizationMembers).toHaveBeenCalledWith('org-1');
  });
});

describe('GET /api/organizations/:id/metadata', () => {
  it('returns the metadata bag', async () => {
    mockService.getOrganizationMetadata.mockResolvedValue({ theme: 'dark' });

    const res = await req('GET', '/api/organizations/org-1/metadata');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ theme: 'dark' });
    expect(mockService.getOrganizationMetadata).toHaveBeenCalledWith('org-1');
  });
});

describe('PUT /api/organizations/:id/metadata', () => {
  it('upserts metadata and returns the updated bag', async () => {
    mockService.upsertOrganizationMetadata.mockResolvedValue({
      theme: 'light'
    });

    const res = await req('PUT', '/api/organizations/org-1/metadata', {
      entries: { theme: 'light' }
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ theme: 'light' });
    expect(mockService.upsertOrganizationMetadata).toHaveBeenCalledWith(
      'org-1',
      { theme: 'light' }
    );
  });

  it('returns 400 when entries is missing', async () => {
    const res = await req('PUT', '/api/organizations/org-1/metadata', {});

    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
    expect(mockService.upsertOrganizationMetadata).not.toHaveBeenCalled();
  });

  it('returns 400 when an entry value has the wrong type', async () => {
    const res = await req('PUT', '/api/organizations/org-1/metadata', {
      entries: { theme: 42 }
    });

    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
  });
});
