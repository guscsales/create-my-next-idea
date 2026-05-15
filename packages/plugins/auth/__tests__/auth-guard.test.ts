import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetSession = vi.fn();
const mockRedirect = vi.fn();

const { mockGetSubscriptionByUserId } = vi.hoisted(() => ({
  mockGetSubscriptionByUserId: vi.fn()
}));

let mockOrgRows: Array<Record<string, unknown>> = [];

vi.mock('@/env', () => ({
  env: {
    DATABASE_URL: 'postgres://test:test@localhost:5432/test',
    BETTER_AUTH_SECRET: 'test-secret',
    BETTER_AUTH_URL: 'http://localhost:2609',
    BETTER_AUTH_ALLOWED_ORIGINS: 'http://localhost:2609'
  }
}));

vi.mock(
  '@/packages/factory/subscriptions/services/subscription-service',
  () => ({
    getSubscriptionByUserId: (...args: unknown[]) =>
      mockGetSubscriptionByUserId(...args),
    resolveBillingOrgIdForUser: vi.fn(async () => 'org_1')
  })
);

vi.mock('@/packages/plugins/database/primary/client', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => mockOrgRows
        })
      })
    })
  }
}));

beforeEach(() => {
  mockGetSession.mockReset();
  mockRedirect.mockReset();
  mockOrgRows = [];
  mockGetSubscriptionByUserId.mockReset();
  mockGetSubscriptionByUserId.mockResolvedValue(null);
});

vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue(new Headers())
}));

vi.mock('next/navigation', () => ({
  redirect: (...args: unknown[]) => {
    mockRedirect(...args);
    throw new Error('NEXT_REDIRECT');
  }
}));

vi.mock('@/packages/plugins/auth/auth', () => ({
  auth: {
    api: {
      getSession: (...args: unknown[]) => mockGetSession(...args)
    }
  }
}));

describe('requireSession', () => {
  it('should redirect to login when no session', async () => {
    mockGetSession.mockResolvedValue(null);

    const { requireSession } = await import('../auth-guard');

    await expect(requireSession('/admin')).rejects.toThrow('NEXT_REDIRECT');
    expect(mockRedirect).toHaveBeenCalledWith('/auth/login?r=%2Fadmin');
  });

  it('should redirect to login without path when no redirectPath', async () => {
    mockGetSession.mockResolvedValue(null);

    const { requireSession } = await import('../auth-guard');

    await expect(requireSession()).rejects.toThrow('NEXT_REDIRECT');
    expect(mockRedirect).toHaveBeenCalledWith('/auth/login');
  });

  it('should return bound session when authenticated', async () => {
    mockGetSession.mockResolvedValue({
      user: {
        id: '1',
        name: 'Test User',
        email: 'test@test.com',
        role: 'admin'
      },
      session: { id: 's1' }
    });

    const { requireSession } = await import('../auth-guard');

    const result = await requireSession('/admin');
    expect(result).toBeDefined();
    expect(result!.user.name).toBe('Test User');
    expect(result!.user.initials).toBe('TU');
    expect(result!.ability).toBeDefined();
  });
});

describe('requireAbility', () => {
  it('should pass for admin accessing Dashboard', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: '1', name: 'Admin', email: 'admin@test.com', role: 'admin' },
      session: { id: 's1' }
    });

    const { requireAbility } = await import('../auth-guard');

    const result = await requireAbility('read', 'Dashboard');
    expect(result).toBeDefined();
    expect(result.ability.can('read', 'Dashboard')).toBe(true);
  });

  it('should redirect user role when accessing Dashboard', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: '2', name: 'Regular', email: 'user@test.com', role: 'user' },
      session: { id: 's2' }
    });

    const { requireAbility } = await import('../auth-guard');

    await expect(requireAbility('read', 'Dashboard')).rejects.toThrow(
      'NEXT_REDIRECT'
    );
    expect(mockRedirect).toHaveBeenCalledWith('/admin');
  });

  it('should pass for user role accessing Content', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: '2', name: 'Regular', email: 'user@test.com', role: 'user' },
      session: { id: 's2' }
    });

    const { requireAbility } = await import('../auth-guard');

    const result = await requireAbility('read', 'Content');
    expect(result).toBeDefined();
    expect(result.ability.can('read', 'Content')).toBe(true);
  });

  it('should redirect user role when managing Organization', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: '2', name: 'Regular', email: 'user@test.com', role: 'user' },
      session: { id: 's2' }
    });

    const { requireAbility } = await import('../auth-guard');

    await expect(requireAbility('manage', 'Organization')).rejects.toThrow(
      'NEXT_REDIRECT'
    );
    expect(mockRedirect).toHaveBeenCalledWith('/admin');
  });

  it('should default to user role when role is null', async () => {
    mockGetSession.mockResolvedValue({
      user: { id: '3', name: 'No Role', email: 'norole@test.com', role: null },
      session: { id: 's3' }
    });

    const { requireAbility } = await import('../auth-guard');

    await expect(requireAbility('read', 'Dashboard')).rejects.toThrow(
      'NEXT_REDIRECT'
    );
    expect(mockRedirect).toHaveBeenCalledWith('/admin');
  });

  it('should redirect to login when no session', async () => {
    mockGetSession.mockResolvedValue(null);

    const { requireAbility } = await import('../auth-guard');

    await expect(requireAbility('read', 'Dashboard', '/admin')).rejects.toThrow(
      'NEXT_REDIRECT'
    );
    expect(mockRedirect).toHaveBeenCalledWith('/auth/login?r=%2Fadmin');
  });
});

describe('isTrialExpired', () => {
  it('returns false when plan is not trial', async () => {
    const { isTrialExpired } = await import('../auth-guard');
    expect(isTrialExpired('starter', new Date('2020-01-01'))).toBe(false);
    expect(isTrialExpired('pro', new Date('2020-01-01'))).toBe(false);
  });

  it('returns false when trialEndsAt is null/undefined', async () => {
    const { isTrialExpired } = await import('../auth-guard');
    expect(isTrialExpired('trial', null)).toBe(false);
    expect(isTrialExpired('trial', undefined)).toBe(false);
  });

  it('returns true when on trial plan and trialEndsAt < now', async () => {
    const { isTrialExpired } = await import('../auth-guard');
    const now = new Date('2026-06-01');
    const past = new Date('2026-05-01');
    expect(isTrialExpired('trial', past, now)).toBe(true);
  });

  it('returns false when on trial plan and trialEndsAt > now', async () => {
    const { isTrialExpired } = await import('../auth-guard');
    const now = new Date('2026-06-01');
    const future = new Date('2026-07-01');
    expect(isTrialExpired('trial', future, now)).toBe(false);
  });
});

describe('requireBillingActive', () => {
  function buildSession(overrides: { activeOrganizationId?: string } = {}) {
    return {
      user: {
        id: 'u1',
        name: 'User',
        email: 'u@test.com',
        role: 'user'
      },
      session: {
        id: 's1',
        activeOrganizationId: overrides.activeOrganizationId ?? 'org_1'
      }
    };
  }

  it('skips when current path is already billing (avoids redirect loop)', async () => {
    mockGetSession.mockResolvedValue(buildSession());
    mockOrgRows = [{ id: 'org_1' }];
    mockGetSubscriptionByUserId.mockResolvedValue({
      planStatus: 'past_due',
      plan: 'starter',
      trialEndsAt: null
    });

    const { requireBillingActive } = await import('../auth-guard');
    await expect(
      requireBillingActive('/admin/billing')
    ).resolves.toBeUndefined();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it('redirects to billing when planStatus is past_due', async () => {
    mockGetSession.mockResolvedValue(buildSession());
    mockOrgRows = [{ id: 'org_1' }];
    mockGetSubscriptionByUserId.mockResolvedValue({
      planStatus: 'past_due',
      plan: 'starter',
      trialEndsAt: null
    });

    const { requireBillingActive } = await import('../auth-guard');
    await expect(requireBillingActive('/admin')).rejects.toThrow(
      'NEXT_REDIRECT'
    );
    expect(mockRedirect).toHaveBeenCalledWith('/admin/billing');
  });

  it('redirects to billing when trial has expired', async () => {
    mockGetSession.mockResolvedValue(buildSession());
    mockOrgRows = [{ id: 'org_1' }];
    mockGetSubscriptionByUserId.mockResolvedValue({
      planStatus: 'active',
      plan: 'trial',
      trialEndsAt: new Date(Date.now() - 1000)
    });

    const { requireBillingActive } = await import('../auth-guard');
    await expect(requireBillingActive('/admin')).rejects.toThrow(
      'NEXT_REDIRECT'
    );
    expect(mockRedirect).toHaveBeenCalledWith('/admin/billing');
  });

  it('does not redirect when trial is still active', async () => {
    mockGetSession.mockResolvedValue(buildSession());
    mockOrgRows = [{ id: 'org_1' }];
    mockGetSubscriptionByUserId.mockResolvedValue({
      planStatus: 'active',
      plan: 'trial',
      trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    });

    const { requireBillingActive } = await import('../auth-guard');
    await expect(requireBillingActive('/admin')).resolves.toBeUndefined();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it('does not redirect when planStatus is active', async () => {
    mockGetSession.mockResolvedValue(buildSession());
    mockOrgRows = [{ id: 'org_1' }];
    mockGetSubscriptionByUserId.mockResolvedValue({
      planStatus: 'active',
      plan: 'starter',
      trialEndsAt: null
    });

    const { requireBillingActive } = await import('../auth-guard');
    await expect(requireBillingActive('/admin')).resolves.toBeUndefined();
    expect(mockRedirect).not.toHaveBeenCalled();
  });
});
