// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// `cache()` from React only works inside a request scope; make it an identity
// wrapper so `getSession` is callable in a plain test.
vi.mock('react', async (orig) => {
  const actual = await orig<typeof import('react')>();
  return { ...actual, cache: <T>(fn: T) => fn };
});

// Env: only the backend URL is needed by the guards.
vi.mock('@/env', () => ({
  env: { NEXT_PUBLIC_API_URL: 'http://backend.test' }
}));

// Forwarded cookie header.
vi.mock('next/headers', () => ({
  headers: async () => ({
    get: (k: string) => (k === 'cookie' ? 'sid=abc' : null)
  })
}));

// `redirect` throws in Next (halts rendering); mirror that so control flow
// stops. Defined via `vi.hoisted` so it exists when the hoisted mock runs.
const { redirect } = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  })
}));
vi.mock('next/navigation', () => ({ redirect }));

const userSession = {
  session: { id: 's1', activeOrganizationId: 'org1' },
  user: {
    id: 'u1',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    image: null,
    role: 'user',
    initials: 'AL'
  },
  organization: null,
  role: 'user'
};

function mockFetch(impl: (url: string) => unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => Promise.resolve(impl(url)))
  );
}

beforeEach(() => {
  redirect.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getSession', () => {
  it('returns null when the backend responds non-ok', async () => {
    mockFetch(() => ({ ok: false, json: async () => null }));
    const { getSession } = await import('../auth-guards');
    expect(await getSession()).toBeNull();
  });

  it('returns null when the backend body is null (no session)', async () => {
    mockFetch(() => ({ ok: true, json: async () => null }));
    const { getSession } = await import('../auth-guards');
    expect(await getSession()).toBeNull();
  });

  it('attaches a CASL ability derived locally from the returned role', async () => {
    mockFetch(() => ({ ok: true, json: async () => userSession }));
    const { getSession } = await import('../auth-guards');
    const session = await getSession();
    expect(session?.user.initials).toBe('AL');
    expect(session?.ability.can('read', 'User')).toBe(true);
    expect(session?.ability.can('manage', 'Organization')).toBe(false);
  });
});

describe('requireSession', () => {
  it('redirects to /auth/login?r=<path> when there is no session', async () => {
    mockFetch(() => ({ ok: false, json: async () => null }));
    const { requireSession } = await import('../auth-guards');

    await expect(requireSession('/admin')).rejects.toThrow(
      'NEXT_REDIRECT:/auth/login?r=%2Fadmin'
    );
    expect(redirect).toHaveBeenCalledWith('/auth/login?r=%2Fadmin');
  });

  it('returns the enriched session when authenticated', async () => {
    mockFetch(() => ({ ok: true, json: async () => userSession }));
    const { requireSession } = await import('../auth-guards');

    const session = await requireSession('/admin');
    expect(session?.user.email).toBe('ada@example.com');
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe('requireAbility', () => {
  it('redirects to /admin when a user role lacks the ability', async () => {
    mockFetch(() => ({ ok: true, json: async () => userSession }));
    const { requireAbility } = await import('../auth-guards');

    await expect(
      requireAbility('manage', 'Organization', '/admin')
    ).rejects.toThrow('NEXT_REDIRECT:/admin');
    expect(redirect).toHaveBeenCalledWith('/admin');
  });

  it('returns the session when the role has the ability', async () => {
    mockFetch(() => ({ ok: true, json: async () => userSession }));
    const { requireAbility } = await import('../auth-guards');

    const session = await requireAbility('read', 'User', '/admin');
    expect(session.user.id).toBe('u1');
    expect(redirect).not.toHaveBeenCalled();
  });
});

describe('requireBillingActive', () => {
  it('redirects to /admin/billing when the org billing is inactive', async () => {
    mockFetch((url) => {
      if (url.includes('/api/session')) {
        return {
          ok: true,
          json: async () => ({ ...userSession, organization: { id: 'org1' } })
        };
      }
      // billing-state
      return {
        ok: true,
        json: async () => ({
          plan: 'starter',
          planStatus: 'past_due',
          trialEndsAt: null,
          isBillingInactive: true,
          isTrialExpired: false,
          active: false
        })
      };
    });
    const { requireBillingActive } = await import('../auth-guards');

    await expect(requireBillingActive('/admin/dashboard')).rejects.toThrow(
      'NEXT_REDIRECT:/admin/billing'
    );
    expect(redirect).toHaveBeenCalledWith('/admin/billing');
  });

  it('does not redirect when already on the billing path', async () => {
    mockFetch(() => ({
      ok: true,
      json: async () => ({ ...userSession, organization: { id: 'org1' } })
    }));
    const { requireBillingActive } = await import('../auth-guards');

    await requireBillingActive('/admin/billing');
    expect(redirect).not.toHaveBeenCalled();
  });
});
