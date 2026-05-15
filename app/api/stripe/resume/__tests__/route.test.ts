import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: { STRIPE_SECRET_KEY: 'sk_test_123' }
}));

const mockRequireSession = vi.fn();
const mockGetSubscriptionIdForUser = vi.fn();
const subscriptionsUpdate = vi.fn();
const mockSyncSubscriptionToOrg = vi.fn();

vi.mock('@/packages/plugins/auth/auth-guard', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args)
}));

vi.mock('@/packages/factory/billing/services/billing-state-service', () => ({
  syncSubscriptionToOrg: (...args: unknown[]) =>
    mockSyncSubscriptionToOrg(...args)
}));

vi.mock('@/packages/plugins/stripe', () => ({
  getStripeClient: () => ({
    subscriptions: {
      update: (...args: unknown[]) => subscriptionsUpdate(...args)
    }
  }),
  getSubscriptionIdForUser: (...args: unknown[]) =>
    mockGetSubscriptionIdForUser(...args)
}));

const { POST } = await import('../route');

function buildSession(overrides: { canUpdateSettings?: boolean } = {}) {
  const { canUpdateSettings = true } = overrides;
  return {
    user: { id: 'user_1', name: 'Test', email: 't@test.com' },
    organization: { id: 'org_1' },
    ability: {
      can: (action: string, subject: string) => {
        if (action === 'update' && subject === 'Settings') {
          return canUpdateSettings;
        }
        return false;
      }
    }
  };
}

beforeEach(() => {
  mockRequireSession.mockReset();
  mockGetSubscriptionIdForUser.mockReset();
  subscriptionsUpdate.mockReset();
  mockSyncSubscriptionToOrg.mockReset();
  mockSyncSubscriptionToOrg.mockResolvedValue({
    userId: 'user_1',
    previousPlanStatus: 'active',
    nextPlanStatus: 'active',
    previousCancelAtPeriodEnd: true,
    nextCancelAtPeriodEnd: false
  });
});

describe('POST /api/stripe/resume', () => {
  it('returns 403 when the user lacks update Settings ability', async () => {
    mockRequireSession.mockResolvedValue(
      buildSession({ canUpdateSettings: false })
    );
    const response = await POST();
    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.error).toBe('forbidden');
  });

  it('returns 400 when the user has no subscription', async () => {
    mockRequireSession.mockResolvedValue(buildSession());
    mockGetSubscriptionIdForUser.mockResolvedValue(null);
    const response = await POST();
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('no_subscription');
    expect(subscriptionsUpdate).not.toHaveBeenCalled();
  });

  it('passes cancel_at_period_end:false to Stripe and returns ok', async () => {
    mockRequireSession.mockResolvedValue(buildSession());
    mockGetSubscriptionIdForUser.mockResolvedValue('sub_123');
    subscriptionsUpdate.mockResolvedValue({});
    const response = await POST();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({ ok: true });
    expect(subscriptionsUpdate).toHaveBeenCalledWith('sub_123', {
      cancel_at_period_end: false
    });
  });

  it('returns 500 when Stripe call throws', async () => {
    mockRequireSession.mockResolvedValue(buildSession());
    mockGetSubscriptionIdForUser.mockResolvedValue('sub_123');
    subscriptionsUpdate.mockRejectedValue(new Error('stripe down'));
    const response = await POST();
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error).toBe('resume_failed');
  });
});
