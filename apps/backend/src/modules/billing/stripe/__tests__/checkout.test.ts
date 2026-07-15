import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    PAYMENT_PROVIDER_SECRET_KEY: 'sk_test_123',
    PAYMENT_PROVIDER_PRICE_STARTER: 'price_solo',
    PAYMENT_PROVIDER_PRICE_PRO: 'price_scale'
  }
}));

const sessionsCreate = vi.fn();

vi.mock('../client', () => ({
  getStripeClient: () => ({
    checkout: {
      sessions: { create: (...args: unknown[]) => sessionsCreate(...args) }
    }
  })
}));

vi.mock('../customer', () => ({
  getOrCreateStripeCustomer: vi.fn(async ({ userId }: { userId: string }) => ({
    customerId: `cus_for_${userId}`
  }))
}));

beforeEach(() => {
  sessionsCreate.mockReset();
});

describe('createHostedCheckoutSession', () => {
  it('throws for the enterprise (custom-priced) plan', async () => {
    const { createHostedCheckoutSession } = await import('../checkout');
    await expect(
      createHostedCheckoutSession({
        userId: 'user_1',
        planId: 'enterprise',
        successUrl: 'http://x/success',
        cancelUrl: 'http://x/cancel'
      })
    ).rejects.toThrow(/not available/i);
  });

  it('creates a hosted checkout session with adaptive_pricing and no explicit currency', async () => {
    sessionsCreate.mockResolvedValue({
      id: 'cs_123',
      url: 'https://checkout.stripe.com/c/pay/cs_123'
    });

    const { createHostedCheckoutSession } = await import('../checkout');
    const result = await createHostedCheckoutSession({
      userId: 'user_1',
      planId: 'starter',
      successUrl: 'http://x/success',
      cancelUrl: 'http://x/cancel'
    });

    expect(result).toEqual({
      url: 'https://checkout.stripe.com/c/pay/cs_123',
      sessionId: 'cs_123'
    });
    const call = sessionsCreate.mock.calls[0][0];
    expect(call).toMatchObject({
      ui_mode: 'hosted_page',
      mode: 'subscription',
      customer: 'cus_for_user_1',
      line_items: [{ price: 'price_solo', quantity: 1 }],
      adaptive_pricing: { enabled: true },
      success_url: 'http://x/success',
      cancel_url: 'http://x/cancel',
      metadata: { userId: 'user_1', planId: 'starter' }
    });
    expect(call.currency).toBeUndefined();
  });

  it('never sends trial_end (subscription starts immediately on checkout)', async () => {
    sessionsCreate.mockResolvedValue({
      id: 'cs_2',
      url: 'https://checkout.stripe.com/c/pay/cs_2'
    });

    const { createHostedCheckoutSession } = await import('../checkout');
    await createHostedCheckoutSession({
      userId: 'user_1',
      planId: 'pro',
      successUrl: 'http://x/s',
      cancelUrl: 'http://x/c'
    });

    const call = sessionsCreate.mock.calls[0][0];
    expect(call.subscription_data.trial_end).toBeUndefined();
    expect(call.subscription_data.metadata).toEqual({
      userId: 'user_1',
      planId: 'pro'
    });
  });

  it('throws when Stripe omits url', async () => {
    sessionsCreate.mockResolvedValue({ id: 'cs_4', url: null });
    const { createHostedCheckoutSession } = await import('../checkout');
    await expect(
      createHostedCheckoutSession({
        userId: 'user_1',
        planId: 'starter',
        successUrl: 'http://x/s',
        cancelUrl: 'http://x/c'
      })
    ).rejects.toThrow(/url/i);
  });
});
