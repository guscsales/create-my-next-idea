import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    STRIPE_PRICE_STARTER: 'price_solo',
    STRIPE_PRICE_PRO: 'price_scale'
  }
}));

const getSubscriptionByStripeCustomerId = vi.fn();
const resolveBillingOrgIdForUser = vi.fn();
const getOwnerUserIdForOrganization = vi.fn();
const getSubscriptionByUserId = vi.fn();

vi.mock(
  '@/packages/factory/subscriptions/services/subscription-service',
  () => ({
    getSubscriptionByStripeCustomerId: (...args: unknown[]) =>
      getSubscriptionByStripeCustomerId(...args),
    resolveBillingOrgIdForUser: (...args: unknown[]) =>
      resolveBillingOrgIdForUser(...args),
    getOwnerUserIdForOrganization: (...args: unknown[]) =>
      getOwnerUserIdForOrganization(...args),
    getSubscriptionByUserId: (...args: unknown[]) =>
      getSubscriptionByUserId(...args)
  })
);

const orgRows: Array<{
  id: string;
  planStatus: string;
  stripeCustomerId: string;
  cancelAtPeriodEnd?: boolean;
}> = [];

const updatePayloads: Record<string, unknown>[] = [];
const insertValues = vi.fn();

vi.mock('@/packages/plugins/database/primary/client', () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => orgRows.slice(0, 1)
        })
      })
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => {
        updatePayloads.push(values);
        return { where: async () => undefined };
      }
    }),
    insert: () => ({
      values: (values: Record<string, unknown>) => {
        insertValues(values);
        return { onConflictDoNothing: async () => undefined };
      }
    })
  }
}));

beforeEach(() => {
  orgRows.length = 0;
  updatePayloads.length = 0;
  insertValues.mockReset();
  getSubscriptionByStripeCustomerId.mockReset();
  resolveBillingOrgIdForUser.mockReset();
  getOwnerUserIdForOrganization.mockReset();
  getSubscriptionByUserId.mockReset();

  getSubscriptionByStripeCustomerId.mockResolvedValue({
    id: 'subrow_1',
    userId: 'u1',
    plan: 'pro',
    planStatus: 'active',
    trialEndsAt: null,
    currentPeriodStart: null,
    currentPeriodEnd: null,
    stripeCustomerId: 'cus_1',
    stripeSubscriptionId: 'sub_prev',
    billingCurrency: 'usd',
    createdAt: new Date(),
    updatedAt: new Date()
  });
  resolveBillingOrgIdForUser.mockResolvedValue('org_1');
  getOwnerUserIdForOrganization.mockResolvedValue('u1');
  getSubscriptionByUserId.mockResolvedValue(null);
});

describe('mapStripeStatus', () => {
  it('maps stripe statuses to internal plan statuses (trialing folds into active)', async () => {
    const { mapStripeStatus } = await import('../billing-state-service');
    expect(mapStripeStatus('trialing')).toBe('active');
    expect(mapStripeStatus('active')).toBe('active');
    expect(mapStripeStatus('past_due')).toBe('past_due');
    expect(mapStripeStatus('unpaid')).toBe('past_due');
    expect(mapStripeStatus('canceled')).toBe('canceled');
    expect(mapStripeStatus('incomplete')).toBe('past_due');
    expect(mapStripeStatus('incomplete_expired')).toBe('past_due');
    expect(mapStripeStatus('paused')).toBe('past_due');
  });
});

describe('resolvePlanIdFromPriceId', () => {
  it('resolves the plan id for known multi-currency Stripe prices', async () => {
    const { resolvePlanIdFromPriceId } = await import(
      '../billing-state-service'
    );
    expect(resolvePlanIdFromPriceId('price_solo')).toBe('starter');
    expect(resolvePlanIdFromPriceId('price_scale')).toBe('pro');
  });

  it('returns null for unknown price ids', async () => {
    const { resolvePlanIdFromPriceId } = await import(
      '../billing-state-service'
    );
    expect(resolvePlanIdFromPriceId('price_unknown')).toBeNull();
  });
});

describe('syncSubscriptionToOrg', () => {
  it('updates subscription row from Stripe subscription payload', async () => {
    orgRows.push({
      id: 'org_1',
      planStatus: 'active',
      stripeCustomerId: 'cus_1'
    });

    const { syncSubscriptionToOrg } = await import('../billing-state-service');
    const subscription = {
      id: 'sub_1',
      customer: 'cus_1',
      status: 'active' as const,
      trial_end: 1735689600,
      current_period_end: 1738368000,
      items: { data: [{ price: { id: 'price_scale' } }] }
    };
    const result = await syncSubscriptionToOrg(
      subscription as unknown as Parameters<typeof syncSubscriptionToOrg>[0]
    );

    expect(result).toEqual({
      userId: 'u1',
      previousPlanStatus: 'active',
      nextPlanStatus: 'active',
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: false
    });

    expect(updatePayloads).toHaveLength(1);
    expect(updatePayloads[0]).toEqual(
      expect.objectContaining({
        planStatus: 'active',
        stripeSubscriptionId: 'sub_1',
        plan: 'pro',
        trialEndsAt: null,
        currentPeriodEnd: new Date(1738368000 * 1000),
        cancelAtPeriodEnd: false,
        cancelAt: null
      })
    );
  });

  it('Stripe-side trialing status folds into active and clears trialEndsAt', async () => {
    orgRows.push({
      id: 'org_2',
      planStatus: 'active',
      stripeCustomerId: 'cus_2'
    });
    getSubscriptionByStripeCustomerId.mockResolvedValue({
      id: 'subrow_2',
      userId: 'u2',
      plan: 'starter',
      planStatus: 'active',
      trialEndsAt: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      stripeCustomerId: 'cus_2',
      stripeSubscriptionId: 'sub_prev',
      billingCurrency: 'usd',
      createdAt: new Date(),
      updatedAt: new Date()
    });
    resolveBillingOrgIdForUser.mockResolvedValue('org_2');

    const { syncSubscriptionToOrg } = await import('../billing-state-service');
    const subscription = {
      id: 'sub_2',
      customer: 'cus_2',
      status: 'trialing' as const,
      trial_end: 1735689600,
      current_period_end: 1738368000,
      items: { data: [{ price: { id: 'price_solo' } }] }
    };
    await syncSubscriptionToOrg(
      subscription as unknown as Parameters<typeof syncSubscriptionToOrg>[0]
    );
    expect(updatePayloads[0]).toEqual(
      expect.objectContaining({
        planStatus: 'active',
        trialEndsAt: null
      })
    );
  });

  it('returns null when no org matches the customer', async () => {
    getSubscriptionByStripeCustomerId.mockResolvedValue(null);
    orgRows.length = 0;

    const { syncSubscriptionToOrg } = await import('../billing-state-service');
    const subscription = {
      id: 'sub_1',
      customer: 'cus_unknown',
      status: 'active' as const,
      trial_end: null,
      items: { data: [{ price: { id: 'price_solo' } }] }
    };
    const result = await syncSubscriptionToOrg(
      subscription as unknown as Parameters<typeof syncSubscriptionToOrg>[0]
    );
    expect(result).toBeNull();
    expect(updatePayloads).toHaveLength(0);
  });

  it('persists cancel_at_period_end and cancel_at on the subscription row', async () => {
    orgRows.push({
      id: 'org_1',
      planStatus: 'active',
      stripeCustomerId: 'cus_1',
      cancelAtPeriodEnd: false
    });
    const { syncSubscriptionToOrg } = await import('../billing-state-service');
    const subscription = {
      id: 'sub_1',
      customer: 'cus_1',
      status: 'active' as const,
      trial_end: null,
      cancel_at_period_end: true,
      cancel_at: 1738368000,
      current_period_end: 1738368000,
      items: { data: [{ price: { id: 'price_solo' } }] }
    };
    const result = await syncSubscriptionToOrg(
      subscription as unknown as Parameters<typeof syncSubscriptionToOrg>[0]
    );
    expect(result).toMatchObject({
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: true
    });
    expect(updatePayloads[0]).toEqual(
      expect.objectContaining({
        cancelAtPeriodEnd: true,
        cancelAt: new Date(1738368000 * 1000)
      })
    );
  });

  it('clears trialEndsAt when the subscription has no trial_end', async () => {
    orgRows.push({
      id: 'org_1',
      planStatus: 'active',
      stripeCustomerId: 'cus_1'
    });
    const { syncSubscriptionToOrg } = await import('../billing-state-service');
    const subscription = {
      id: 'sub_2',
      customer: 'cus_1',
      status: 'active' as const,
      trial_end: null,
      items: { data: [{ price: { id: 'price_solo' } }] }
    };
    await syncSubscriptionToOrg(
      subscription as unknown as Parameters<typeof syncSubscriptionToOrg>[0]
    );
    expect(updatePayloads[0]).toEqual(
      expect.objectContaining({ trialEndsAt: null })
    );
  });

  it('returns null when Stripe customer cannot be resolved to a user', async () => {
    getSubscriptionByStripeCustomerId.mockResolvedValue(null);
    getSubscriptionByUserId.mockResolvedValue(null);
    getOwnerUserIdForOrganization.mockResolvedValue(null);
    orgRows.length = 0;

    const { syncSubscriptionToOrg } = await import('../billing-state-service');
    const result = await syncSubscriptionToOrg({
      id: 'sub_new',
      customer: 'cus_unknown',
      status: 'active',
      trial_end: null,
      current_period_end: 1738368000,
      items: { data: [{ price: { id: 'price_solo' } }] }
    } as unknown as Parameters<typeof syncSubscriptionToOrg>[0]);

    expect(result).toBeNull();
    expect(insertValues).not.toHaveBeenCalled();
  });
});

describe('applySubscriptionDeleted', () => {
  it('flips planStatus to canceled and clears cancel flags on subscription', async () => {
    orgRows.push({
      id: 'org_1',
      planStatus: 'active',
      stripeCustomerId: 'cus_1'
    });
    const { applySubscriptionDeleted } = await import(
      '../billing-state-service'
    );
    const result = await applySubscriptionDeleted({
      id: 'sub_1',
      customer: 'cus_1'
    } as unknown as Parameters<typeof applySubscriptionDeleted>[0]);
    expect(result).toEqual({ userId: 'u1' });
    expect(updatePayloads[0]).toEqual(
      expect.objectContaining({
        planStatus: 'canceled',
        cancelAtPeriodEnd: false,
        cancelAt: null
      })
    );
  });
});

describe('applyInvoicePaymentFailed', () => {
  it('flips planStatus to past_due on subscription', async () => {
    orgRows.push({
      id: 'org_1',
      planStatus: 'active',
      stripeCustomerId: 'cus_1'
    });
    const { applyInvoicePaymentFailed } = await import(
      '../billing-state-service'
    );
    const result = await applyInvoicePaymentFailed({
      id: 'in_1',
      customer: 'cus_1'
    } as unknown as Parameters<typeof applyInvoicePaymentFailed>[0]);
    expect(result).toEqual({ userId: 'u1' });
    expect(updatePayloads).toHaveLength(1);
    expect(updatePayloads[0].planStatus).toBe('past_due');
  });
});

describe('recordProcessedStripeEvent', () => {
  it('inserts the event id into stripe_event with onConflictDoNothing', async () => {
    const { recordProcessedStripeEvent } = await import(
      '../billing-state-service'
    );
    await recordProcessedStripeEvent('evt_1', 'customer.subscription.updated');
    expect(insertValues).toHaveBeenCalledWith({
      id: 'evt_1',
      type: 'customer.subscription.updated'
    });
  });
});
