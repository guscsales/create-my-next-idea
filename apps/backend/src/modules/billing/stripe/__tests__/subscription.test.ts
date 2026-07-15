import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    PAYMENT_PROVIDER_SECRET_KEY: 'sk_test_123',
    PAYMENT_PROVIDER_PRICE_STARTER: 'price_solo',
    PAYMENT_PROVIDER_PRICE_PRO: 'price_scale'
  }
}));

const subscriptionsRetrieve = vi.fn();
const subscriptionsUpdate = vi.fn();

vi.mock('../client', () => ({
  getStripeClient: () => ({
    subscriptions: {
      retrieve: (...args: unknown[]) => subscriptionsRetrieve(...args),
      update: (...args: unknown[]) => subscriptionsUpdate(...args)
    }
  })
}));

const getSubscriptionByOrganizationId = vi.fn();
const setPlan = vi.fn();

vi.mock('../../factory', () => ({
  getSubscriptionService: () => ({
    getSubscriptionByOrganizationId: (...args: unknown[]) =>
      getSubscriptionByOrganizationId(...args),
    setPlan: (...args: unknown[]) => setPlan(...args)
  })
}));

beforeEach(() => {
  subscriptionsRetrieve.mockReset();
  subscriptionsUpdate.mockReset();
  setPlan.mockReset();
  getSubscriptionByOrganizationId.mockReset();
  getSubscriptionByOrganizationId.mockResolvedValue({
    id: 'subrow_1',
    userId: 'u1',
    plan: 'starter',
    stripeSubscriptionId: 'sub_existing'
  });
});

describe('updateSubscriptionPlan', () => {
  it('throws when the org has no stripeSubscriptionId', async () => {
    getSubscriptionByOrganizationId.mockResolvedValue({
      id: 'subrow_1',
      userId: 'u1',
      plan: 'starter',
      stripeSubscriptionId: null
    });
    const { updateSubscriptionPlan } = await import('../subscription');
    await expect(
      updateSubscriptionPlan({ orgId: 'org_1', planId: 'pro' })
    ).rejects.toThrow(/no active subscription/i);
    expect(subscriptionsUpdate).not.toHaveBeenCalled();
    expect(setPlan).not.toHaveBeenCalled();
  });

  it('throws when the subscription has no items', async () => {
    subscriptionsRetrieve.mockResolvedValue({
      id: 'sub_existing',
      items: { data: [] }
    });
    const { updateSubscriptionPlan } = await import('../subscription');
    await expect(
      updateSubscriptionPlan({ orgId: 'org_1', planId: 'pro' })
    ).rejects.toThrow(/no items/i);
  });

  it('swaps the price item with proration_behavior none and persists the plan', async () => {
    subscriptionsRetrieve.mockResolvedValue({
      id: 'sub_existing',
      items: { data: [{ id: 'si_1', price: { id: 'price_solo' } }] }
    });
    subscriptionsUpdate.mockResolvedValue({ id: 'sub_existing' });

    const { updateSubscriptionPlan } = await import('../subscription');
    const result = await updateSubscriptionPlan({
      orgId: 'org_1',
      planId: 'pro'
    });

    expect(result).toEqual({ subscriptionId: 'sub_existing' });
    expect(subscriptionsUpdate).toHaveBeenCalledWith('sub_existing', {
      items: [{ id: 'si_1', price: 'price_scale' }],
      proration_behavior: 'none'
    });
    expect(setPlan).toHaveBeenCalledWith('u1', 'pro');
  });

  it('throws when the target plan has no Stripe price (e.g., enterprise)', async () => {
    subscriptionsRetrieve.mockResolvedValue({
      id: 'sub_existing',
      items: { data: [{ id: 'si_1', price: { id: 'price_solo' } }] }
    });
    const { updateSubscriptionPlan } = await import('../subscription');
    await expect(
      updateSubscriptionPlan({ orgId: 'org_1', planId: 'enterprise' })
    ).rejects.toThrow(/no Stripe price/i);
    expect(subscriptionsUpdate).not.toHaveBeenCalled();
  });
});
