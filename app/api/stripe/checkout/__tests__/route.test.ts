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
const mockCreateHostedCheckoutSession = vi.fn();

vi.mock('@/packages/plugins/auth/auth-guard', () => ({
  requireSession: (...args: unknown[]) => mockRequireSession(...args)
}));

vi.mock('@/packages/plugins/stripe', () => ({
  createHostedCheckoutSession: (...args: unknown[]) =>
    mockCreateHostedCheckoutSession(...args)
}));

const { POST } = await import('../route');

function buildRequest(body: unknown): Request {
  return new Request('http://localhost:2609/api/stripe/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

function buildSession() {
  return {
    user: { id: 'user_1', name: 'Test', email: 't@test.com' }
  };
}

beforeEach(() => {
  mockRequireSession.mockReset();
  mockCreateHostedCheckoutSession.mockReset();
});

describe('POST /api/stripe/checkout', () => {
  it('returns 400 when planId is missing or invalid', async () => {
    mockRequireSession.mockResolvedValue(buildSession());
    const response = await POST(buildRequest({ planId: 'bogus' }) as never);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(Array.isArray(body.error)).toBe(true);
  });

  it('returns 400 plan_not_purchasable for trial plan (not directly checkoutable)', async () => {
    mockRequireSession.mockResolvedValue(buildSession());
    const response = await POST(buildRequest({ planId: 'trial' }) as never);
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('plan_not_purchasable');
    expect(mockCreateHostedCheckoutSession).not.toHaveBeenCalled();
  });

  it('returns 400 plan_not_purchasable for studio plan', async () => {
    mockRequireSession.mockResolvedValue(buildSession());
    const response = await POST(
      buildRequest({ planId: 'enterprise' }) as never
    );
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error).toBe('plan_not_purchasable');
    expect(mockCreateHostedCheckoutSession).not.toHaveBeenCalled();
  });

  it('creates hosted checkout session for solo plan and returns url (no currency in payload)', async () => {
    mockRequireSession.mockResolvedValue(buildSession());
    mockCreateHostedCheckoutSession.mockResolvedValue({
      url: 'https://checkout.stripe.com/c/pay/cs_xxx',
      sessionId: 'cs_xxx'
    });
    const response = await POST(buildRequest({ planId: 'starter' }) as never);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.url).toBe('https://checkout.stripe.com/c/pay/cs_xxx');
    const call = mockCreateHostedCheckoutSession.mock.calls[0][0];
    expect(call).toEqual({
      userId: 'user_1',
      planId: 'starter',
      successUrl:
        'http://localhost:2609/admin/billing?session_id={CHECKOUT_SESSION_ID}',
      cancelUrl: 'http://localhost:2609/admin/billing'
    });
    expect(call.currency).toBeUndefined();
  });

  it('creates hosted checkout session for scale plan', async () => {
    mockRequireSession.mockResolvedValue(buildSession());
    mockCreateHostedCheckoutSession.mockResolvedValue({
      url: 'https://checkout.stripe.com/c/pay/cs_yyy',
      sessionId: 'cs_yyy'
    });
    const response = await POST(buildRequest({ planId: 'pro' }) as never);
    expect(response.status).toBe(200);
    expect(mockCreateHostedCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({ planId: 'pro' })
    );
  });

  it('returns 500 when Stripe call fails', async () => {
    mockRequireSession.mockResolvedValue(buildSession());
    mockCreateHostedCheckoutSession.mockRejectedValue(new Error('stripe down'));
    const response = await POST(buildRequest({ planId: 'starter' }) as never);
    expect(response.status).toBe(500);
    const body = await response.json();
    expect(body.error).toBe('checkout_failed');
  });
});
