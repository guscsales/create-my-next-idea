import { Elysia } from 'elysia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnauthorizedError } from '../../../lib/errors';

/**
 * Route-level tests for the metadata module, exercised via
 * `app.handle(new Request(...))` against a minimal app wiring the real global
 * error handler + the module, with the service factory and the session guard
 * mocked. Validation failures always surface the FULL Zod issues array; the
 * account routes 401 when unauthenticated (via the shared handler).
 */
const mockAccountService = {
  getUserMetadata: vi.fn(),
  upsertUserLocale: vi.fn(),
  resolveUserLocale: vi.fn()
};
const mockGlobalService = {
  getDefaultGlobalMetadata: vi.fn(),
  upsertGlobalMetadata: vi.fn()
};
const mockRequireSession = vi.fn();

vi.mock('../factory', () => ({
  getAccountService: () => mockAccountService,
  getGlobalMetadataService: () => mockGlobalService
}));

vi.mock('../../../lib/guards', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args)
}));

const { metadataModule } = await import('../index');
const { errorHandler } = await import('../../../lib/error-handler');

const app = new Elysia().use(errorHandler).use(metadataModule);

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
  mockRequireSession.mockResolvedValue({ user: { id: 'u1' } });
});

describe('GET /api/account/metadata', () => {
  it('returns the user metadata for an authenticated session', async () => {
    mockAccountService.getUserMetadata.mockResolvedValue({ locale: 'pt' });

    const res = await req('GET', '/api/account/metadata');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ locale: 'pt' });
    expect(mockAccountService.getUserMetadata).toHaveBeenCalledWith('u1');
  });

  it('returns 401 when there is no session', async () => {
    mockRequireSession.mockRejectedValue(new UnauthorizedError());

    const res = await req('GET', '/api/account/metadata');

    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe('unauthorized');
    expect(mockAccountService.getUserMetadata).not.toHaveBeenCalled();
  });
});

describe('PUT /api/account/metadata', () => {
  it('updates the locale and returns the resolved locale', async () => {
    mockAccountService.upsertUserLocale.mockResolvedValue(undefined);
    mockAccountService.getUserMetadata.mockResolvedValue({ locale: 'pt' });
    mockAccountService.resolveUserLocale.mockReturnValue('pt');

    const res = await req('PUT', '/api/account/metadata', { locale: 'pt' });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ locale: 'pt' });
    expect(mockAccountService.upsertUserLocale).toHaveBeenCalledWith(
      'u1',
      'pt'
    );
  });

  it('returns 401 when there is no session', async () => {
    mockRequireSession.mockRejectedValue(new UnauthorizedError());

    const res = await req('PUT', '/api/account/metadata', { locale: 'pt' });

    expect(res.status).toBe(401);
    expect(mockAccountService.upsertUserLocale).not.toHaveBeenCalled();
  });

  it('returns 400 with the full issues array for an unsupported locale', async () => {
    const res = await req('PUT', '/api/account/metadata', { locale: 'fr' });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(body.error[0]).toHaveProperty('message');
    expect(body.error[0]).toHaveProperty('path');
    expect(mockAccountService.upsertUserLocale).not.toHaveBeenCalled();
  });

  it('returns 400 when locale is missing', async () => {
    const res = await req('PUT', '/api/account/metadata', {});

    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
    expect(mockAccountService.upsertUserLocale).not.toHaveBeenCalled();
  });
});

describe('GET /api/global-metadata', () => {
  it('returns the global metadata bag', async () => {
    mockGlobalService.getDefaultGlobalMetadata.mockResolvedValue({
      appName: 'CMNI'
    });

    const res = await req('GET', '/api/global-metadata');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ appName: 'CMNI' });
  });
});

describe('PUT /api/global-metadata', () => {
  it('upserts entries and returns the updated bag', async () => {
    mockGlobalService.upsertGlobalMetadata.mockResolvedValue({
      appName: 'Updated'
    });

    const res = await req('PUT', '/api/global-metadata', {
      entries: { appName: 'Updated' }
    });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ appName: 'Updated' });
    expect(mockGlobalService.upsertGlobalMetadata).toHaveBeenCalledWith({
      appName: 'Updated'
    });
  });

  it('accepts arrays and nested objects as entry values', async () => {
    mockGlobalService.upsertGlobalMetadata.mockResolvedValue({});

    const res = await req('PUT', '/api/global-metadata', {
      entries: {
        authenticatedPaths: ['^/admin'],
        cmsSettings: { source: './.cms/database' }
      }
    });

    expect(res.status).toBe(200);
    expect(mockGlobalService.upsertGlobalMetadata).toHaveBeenCalledWith({
      authenticatedPaths: ['^/admin'],
      cmsSettings: { source: './.cms/database' }
    });
  });

  it('returns 400 with the full issues array when entries is missing', async () => {
    const res = await req('PUT', '/api/global-metadata', {});

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(body.error[0]).toHaveProperty('path');
    expect(mockGlobalService.upsertGlobalMetadata).not.toHaveBeenCalled();
  });

  it('returns 400 when entries is not an object', async () => {
    const res = await req('PUT', '/api/global-metadata', { entries: 'nope' });

    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
    expect(mockGlobalService.upsertGlobalMetadata).not.toHaveBeenCalled();
  });
});
