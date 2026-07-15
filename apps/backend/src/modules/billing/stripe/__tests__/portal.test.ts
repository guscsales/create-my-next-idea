import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: { PAYMENT_PROVIDER_SECRET_KEY: 'sk_test_123' }
}));

const portalCreate = vi.fn();

vi.mock('../client', () => ({
  getStripeClient: () => ({
    billingPortal: {
      sessions: { create: (...args: unknown[]) => portalCreate(...args) }
    }
  })
}));

vi.mock('../customer', () => ({
  getOrCreateStripeCustomer: vi.fn(async ({ userId }: { userId: string }) => ({
    customerId: `cus_for_${userId}`
  }))
}));

beforeEach(() => {
  portalCreate.mockReset();
});

describe('createBillingPortalSession', () => {
  it('returns the portal URL', async () => {
    portalCreate.mockResolvedValue({ url: 'https://billing.stripe.com/x' });
    const { createBillingPortalSession } = await import('../portal');
    const result = await createBillingPortalSession({
      userId: 'user_1',
      returnUrl: 'http://x/back'
    });
    expect(result).toEqual({ url: 'https://billing.stripe.com/x' });
    expect(portalCreate).toHaveBeenCalledWith({
      customer: 'cus_for_user_1',
      return_url: 'http://x/back'
    });
  });
});
