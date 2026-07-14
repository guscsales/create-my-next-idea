import { Elysia } from 'elysia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictError } from '../../../lib/errors';

/**
 * Route-level tests for the admin module, exercised via
 * `app.handle(new Request(...))` against a minimal app wiring the real global
 * error handler + the module, with the setup/org/user service factories and
 * Better Auth mocked. Validation failures surface the FULL Zod issues array;
 * the onboard `internal-api-key` guard 401s (backend convention
 * `{ error: 'unauthorized' }`); "already completed" states keep their legacy
 * 409 message strings. `INTERNAL_API_KEY` is `internal-test-key` (vitest config).
 */
const mockSetupService = {
  isSetupRequired: vi.fn(),
  performSetup: vi.fn(),
  isOnboardingCompleted: vi.fn(),
  createAdminUser: vi.fn(),
  promoteUserToAdmin: vi.fn()
};
const mockOrgService = {
  createOrganization: vi.fn()
};
const mockUserService = {
  syncUserOrganizations: vi.fn()
};
const mockSignUpEmail = vi.fn();

vi.mock('../factory', () => ({
  getSetupService: () => mockSetupService
}));

vi.mock('../../organizations/factory', () => ({
  getOrganizationService: () => mockOrgService
}));

vi.mock('../../users/factory', () => ({
  getUserService: () => mockUserService
}));

vi.mock('../../auth/auth', () => ({
  auth: {
    api: {
      signUpEmail: (...args: unknown[]) => mockSignUpEmail(...args)
    }
  }
}));

const { adminModule } = await import('../index');
const { errorHandler } = await import('../../../lib/error-handler');

const app = new Elysia().use(errorHandler).use(adminModule);

const API_KEY = 'internal-test-key';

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
});

describe('GET /api/admin/setup', () => {
  it('returns { setupRequired: true } when setup is required', async () => {
    mockSetupService.isSetupRequired.mockResolvedValue(true);

    const res = await req('GET', '/api/admin/setup');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ setupRequired: true });
  });

  it('returns { setupRequired: false } when setup is complete', async () => {
    mockSetupService.isSetupRequired.mockResolvedValue(false);

    const res = await req('GET', '/api/admin/setup');

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ setupRequired: false });
  });
});

describe('POST /api/admin/setup', () => {
  it('performs setup and returns 201', async () => {
    mockSetupService.performSetup.mockResolvedValue(undefined);

    const res = await req('POST', '/api/admin/setup', {
      name: 'Admin',
      email: 'admin@example.com'
    });

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ success: true });
    expect(mockSetupService.performSetup).toHaveBeenCalledWith({
      name: 'Admin',
      email: 'admin@example.com'
    });
  });

  it('returns 400 with the full issues array when name is missing', async () => {
    const res = await req('POST', '/api/admin/setup', {
      email: 'admin@example.com'
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(body.error[0]).toHaveProperty('message');
    expect(body.error[0]).toHaveProperty('path');
    expect(mockSetupService.performSetup).not.toHaveBeenCalled();
  });

  it('returns 400 when the email is invalid', async () => {
    const res = await req('POST', '/api/admin/setup', {
      name: 'Admin',
      email: 'not-an-email'
    });

    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
    expect(mockSetupService.performSetup).not.toHaveBeenCalled();
  });

  it('returns 409 with the legacy message when setup is already complete', async () => {
    mockSetupService.performSetup.mockRejectedValue(
      new ConflictError('Setup has already been completed')
    );

    const res = await req('POST', '/api/admin/setup', {
      name: 'Admin',
      email: 'admin@example.com'
    });

    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe('Setup has already been completed');
  });
});

describe('POST /api/admin/onboard', () => {
  it('returns 401 when the internal-api-key header is missing', async () => {
    const res = await req('POST', '/api/admin/onboard', {
      name: 'Admin',
      email: 'admin@example.com'
    });

    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe('unauthorized');
    expect(mockSetupService.isOnboardingCompleted).not.toHaveBeenCalled();
  });

  it('returns 401 when the internal-api-key is wrong', async () => {
    const res = await req(
      'POST',
      '/api/admin/onboard',
      { name: 'Admin', email: 'admin@example.com' },
      { 'internal-api-key': 'wrong-key' }
    );

    expect(res.status).toBe(401);
    expect(mockSetupService.isOnboardingCompleted).not.toHaveBeenCalled();
  });

  it('returns 400 with the full issues array for an invalid body', async () => {
    const res = await req(
      'POST',
      '/api/admin/onboard',
      { email: 'not-an-email' },
      { 'internal-api-key': API_KEY }
    );

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(body.error[0]).toHaveProperty('path');
    expect(mockSetupService.isOnboardingCompleted).not.toHaveBeenCalled();
  });

  it('returns 409 when onboarding is already complete', async () => {
    mockSetupService.isOnboardingCompleted.mockResolvedValue(true);

    const res = await req(
      'POST',
      '/api/admin/onboard',
      { name: 'Admin', email: 'admin@example.com' },
      { 'internal-api-key': API_KEY }
    );

    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe(
      'Onboarding has already been completed'
    );
    expect(mockOrgService.createOrganization).not.toHaveBeenCalled();
  });

  it('onboards without a password (creates an admin user directly)', async () => {
    mockSetupService.isOnboardingCompleted.mockResolvedValue(false);
    mockSetupService.createAdminUser.mockResolvedValue('user-1');
    mockOrgService.createOrganization.mockResolvedValue({
      id: 'org-1',
      name: 'Default',
      slug: 'default'
    });
    mockUserService.syncUserOrganizations.mockResolvedValue([]);

    const res = await req(
      'POST',
      '/api/admin/onboard',
      { name: 'Admin', email: 'admin@example.com' },
      { 'internal-api-key': API_KEY }
    );

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      user: { id: 'user-1', name: 'Admin', email: 'admin@example.com' },
      organization: { id: 'org-1', name: 'Default', slug: 'default' }
    });
    expect(mockSetupService.createAdminUser).toHaveBeenCalledWith({
      name: 'Admin',
      email: 'admin@example.com'
    });
    expect(mockSignUpEmail).not.toHaveBeenCalled();
    expect(mockOrgService.createOrganization).toHaveBeenCalledWith({
      name: 'Default',
      slug: 'default'
    });
    expect(mockUserService.syncUserOrganizations).toHaveBeenCalledWith(
      'user-1',
      ['org-1']
    );
  });

  it('onboards with a password (signs up then promotes to admin)', async () => {
    mockSetupService.isOnboardingCompleted.mockResolvedValue(false);
    mockSignUpEmail.mockResolvedValue({ user: { id: 'user-2' } });
    mockSetupService.promoteUserToAdmin.mockResolvedValue(undefined);
    mockOrgService.createOrganization.mockResolvedValue({
      id: 'org-2',
      name: 'Default',
      slug: 'default'
    });
    mockUserService.syncUserOrganizations.mockResolvedValue([]);

    const res = await req(
      'POST',
      '/api/admin/onboard',
      { name: 'Admin', email: 'admin@example.com', password: 'supersecret' },
      { 'internal-api-key': API_KEY }
    );

    expect(res.status).toBe(201);
    expect(mockSignUpEmail).toHaveBeenCalledWith({
      body: {
        email: 'admin@example.com',
        name: 'Admin',
        password: 'supersecret'
      },
      headers: expect.any(Headers)
    });
    expect(mockSetupService.promoteUserToAdmin).toHaveBeenCalledWith('user-2');
    expect(mockSetupService.createAdminUser).not.toHaveBeenCalled();
    expect(mockUserService.syncUserOrganizations).toHaveBeenCalledWith(
      'user-2',
      ['org-2']
    );
  });
});
