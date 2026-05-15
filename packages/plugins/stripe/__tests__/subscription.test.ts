import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    STRIPE_SECRET_KEY: 'sk_test_123',
    STRIPE_PRICE_STARTER: 'price_solo',
    STRIPE_PRICE_PRO: 'price_scale'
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

vi.mock(
  '@/packages/factory/subscriptions/services/subscription-service',
  () => ({
    getSubscriptionByOrganizationId: (...args: unknown[]) =>
      getSubscriptionByOrganizationId(...args)
  })
);

const updateSet = vi.fn();

vi.mock('@/packages/plugins/database/primary/client', () => ({
  db: {
    update: () => ({
      set: (values: Record<string, unknown>) => {
        updateSet(values);
        return { where: async () => undefined };
      }
    })
  }
}));

beforeEach(() => {
  subscriptionsRetrieve.mockReset();
  subscriptionsUpdate.mockReset();
  updateSet.mockReset();
  getSubscriptionByOrganizationId.mockReset();
  getSubscriptionByOrganizationId.mockResolvedValue({
    id: 'subrow_1',
    userId: 'u1',
    plan: 'starter',
    planStatus: 'active',
    trialEndsAt: null,
    currentPeriodStart: null,
    currentPeriodEnd: null,
    stripeCustomerId: 'cus_x',
    stripeSubscriptionId: 'sub_existing',
    billingCurrency: 'usd',
    createdAt: new Date(),
    updatedAt: new Date()
  });
});

describe('updateSubscriptionPlan', () => {
  it('throws when org has no stripeSubscriptionId', async () => {
    getSubscriptionByOrganizationId.mockResolvedValue({
      id: 'subrow_1',
      userId: 'u1',
      plan: 'starter',
      planStatus: 'active',
      trialEndsAt: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      stripeCustomerId: 'cus_x',
      stripeSubscriptionId: null,
      billingCurrency: 'usd',
      createdAt: new Date(),
      updatedAt: new Date()
    });
    const { updateSubscriptionPlan } = await import('../subscription');
    await expect(
      updateSubscriptionPlan({ orgId: 'org_1', planId: 'pro' })
    ).rejects.toThrow(/no active subscription/i);
    expect(subscriptionsUpdate).not.toHaveBeenCalled();
    expect(updateSet).not.toHaveBeenCalled();
  });

  it('throws when subscription has no items', async () => {
    subscriptionsRetrieve.mockResolvedValue({
      id: 'sub_existing',
      items: { data: [] }
    });
    const { updateSubscriptionPlan } = await import('../subscription');
    await expect(
      updateSubscriptionPlan({ orgId: 'org_1', planId: 'pro' })
    ).rejects.toThrow(/no items/i);
  });

  it('swaps the price item with proration_behavior none and writes DB', async () => {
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
    expect(updateSet.mock.calls.length).toBe(1);
    expect(
      updateSet.mock.calls.every((call) => {
        const v = call[0] as Record<string, unknown>;
        return v.plan === 'pro';
      })
    ).toBe(true);
  });

  it('throws when target plan has no Stripe price (e.g., studio)', async () => {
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
