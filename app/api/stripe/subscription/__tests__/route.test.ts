import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    STRIPE_SECRET_KEY: 'sk_test_123',
    NEXT_PUBLIC_WEBSITE_URL: 'http://localhost:2609',
    STRIPE_PRICE_STARTER: 'price_solo',
    STRIPE_PRICE_PRO: 'price_scale'
  }
}));

const mockRequireSession = vi.fn();
const mockUpdateSubscriptionPlan = vi.fn();

vi.mock('@/packages/plugins/auth/auth-guard', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args)
}));

vi.mock('@/packages/plugins/stripe', () => ({
  updateSubscriptionPlan: (...args: unknown[]) =>
    mockUpdateSubscriptionPlan(...args)
}));

const { POST } = await import('../route');

function buildRequest(body: unknown): Request {
  return new Request('http://localhost:2609/api/stripe/subscription', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

function buildSession(opts?: { hasOrg?: boolean; plan?: string }) {
  return {
    organization:
      opts?.hasOrg === false
        ? null
        : { id: 'org_1', plan: opts?.plan ?? 'starter' }
  };
}

beforeEach(() => {
  mockRequireSession.mockReset();
  mockUpdateSubscriptionPlan.mockReset();
});

describe('POST /api/stripe/subscription', () => {
  it('returns 400 when no active organization', async () => {
    mockRequireSession.mockResolvedValue(buildSession({ hasOrg: false }));
    const response = await POST(buildRequest({ planId: 'pro' }) as never);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('no_active_organization');
  });

  it('returns 400 (zod issues) for invalid planId', async () => {
    mockRequireSession.mockResolvedValue(buildSession());
    const response = await POST(buildRequest({ planId: 'bogus' }) as never);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(Array.isArray(body.error)).toBe(true);
  });

  it('returns 400 plan_not_purchasable for studio', async () => {
    mockRequireSession.mockResolvedValue(buildSession());
    const response = await POST(
      buildRequest({ planId: 'enterprise' }) as never
    );
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('plan_not_purchasable');
    expect(mockUpdateSubscriptionPlan).not.toHaveBeenCalled();
  });

  it('returns 400 already_on_plan when target equals current', async () => {
    mockRequireSession.mockResolvedValue(buildSession({ plan: 'pro' }));
    const response = await POST(buildRequest({ planId: 'pro' }) as never);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('already_on_plan');
    expect(mockUpdateSubscriptionPlan).not.toHaveBeenCalled();
  });

  it('happy path: calls updateSubscriptionPlan and returns 200', async () => {
    mockRequireSession.mockResolvedValue(buildSession({ plan: 'starter' }));
    mockUpdateSubscriptionPlan.mockResolvedValue({
      subscriptionId: 'sub_xxx'
    });
    const response = await POST(buildRequest({ planId: 'pro' }) as never);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toEqual({
      ok: true,
      planId: 'pro',
      subscriptionId: 'sub_xxx'
    });
    expect(mockUpdateSubscriptionPlan).toHaveBeenCalledWith({
      orgId: 'org_1',
      planId: 'pro'
    });
  });

  it('returns 500 when helper throws', async () => {
    mockRequireSession.mockResolvedValue(buildSession({ plan: 'starter' }));
    mockUpdateSubscriptionPlan.mockRejectedValue(new Error('stripe down'));
    const response = await POST(buildRequest({ planId: 'pro' }) as never);
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error).toBe('subscription_update_failed');
  });
});
