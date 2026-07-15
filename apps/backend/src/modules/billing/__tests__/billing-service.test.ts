import { beforeEach, describe, expect, it, vi } from 'vitest';

// Price ids drive `resolvePlanIdFromPriceId` (via plans/stripe-prices). Mock the
// env module the source imports (aliased `@/env` == `apps/backend/env.ts`).
vi.mock('@/env', () => ({
  env: {
    PAYMENT_PROVIDER_SECRET_KEY: 'sk_test_123',
    PAYMENT_PROVIDER_WEBHOOK_SECRET: 'whsec_test',
    PAYMENT_PROVIDER_PRICE_STARTER: 'price_solo',
    PAYMENT_PROVIDER_PRICE_PRO: 'price_scale'
  }
}));

const mockTriggerTask = vi.fn();
vi.mock('../../../lib/trigger', () => ({
  triggerTask: (...args: unknown[]) => mockTriggerTask(...args)
}));

const { BillingService, isBillingInactive, isTrialExpired, mapStripeStatus } =
  await import('../billing-service');

type SubRepo = {
  findByStripeCustomerId: ReturnType<typeof vi.fn>;
  findByUserId: ReturnType<typeof vi.fn>;
  findOwnerUserId: ReturnType<typeof vi.fn>;
  updateByUserId: ReturnType<typeof vi.fn>;
  insert: ReturnType<typeof vi.fn>;
};

type EventRepo = {
  exists: ReturnType<typeof vi.fn>;
  record: ReturnType<typeof vi.fn>;
};

function makeService() {
  const subRepo: SubRepo = {
    findByStripeCustomerId: vi.fn().mockResolvedValue(null),
    findByUserId: vi.fn().mockResolvedValue(null),
    findOwnerUserId: vi.fn().mockResolvedValue(null),
    updateByUserId: vi.fn().mockResolvedValue(undefined),
    insert: vi.fn().mockResolvedValue(undefined)
  };
  const eventRepo: EventRepo = {
    exists: vi.fn().mockResolvedValue(false),
    record: vi.fn().mockResolvedValue(undefined)
  };
  // biome-ignore lint/suspicious/noExplicitAny: injecting test doubles for the repositories
  const service = new BillingService(subRepo as any, eventRepo as any);
  return { service, subRepo, eventRepo };
}

// biome-ignore lint/suspicious/noExplicitAny: Stripe payload fixtures are partial
function sub(overrides: Record<string, unknown>): any {
  return {
    id: 'sub_1',
    customer: 'cus_1',
    status: 'active',
    trial_end: null,
    items: { data: [{ price: { id: 'price_scale' } }] },
    metadata: {},
    ...overrides
  };
}

// biome-ignore lint/suspicious/noExplicitAny: Stripe invoice fixtures are partial
function invoice(overrides: Record<string, unknown>): any {
  return { id: 'in_1', ...overrides };
}

beforeEach(() => {
  mockTriggerTask.mockReset();
  mockTriggerTask.mockResolvedValue({ id: 'run_1' });
});

describe('mapStripeStatus', () => {
  it('maps stripe statuses (trialing folds into active)', () => {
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
  it('resolves known multi-currency Stripe prices', () => {
    const { service } = makeService();
    expect(service.resolvePlanIdFromPriceId('price_solo')).toBe('starter');
    expect(service.resolvePlanIdFromPriceId('price_scale')).toBe('pro');
  });

  it('returns null for unknown price ids', () => {
    const { service } = makeService();
    expect(service.resolvePlanIdFromPriceId('price_unknown')).toBeNull();
  });
});

describe('isBillingInactive / isTrialExpired', () => {
  it('flags inactive statuses', () => {
    expect(isBillingInactive('past_due')).toBe(true);
    expect(isBillingInactive('canceled')).toBe(true);
    expect(isBillingInactive('unpaid')).toBe(true);
    expect(isBillingInactive('active')).toBe(false);
    expect(isBillingInactive(null)).toBe(false);
  });

  it('flags an expired trial only for the trial plan', () => {
    const past = new Date(Date.now() - 1000);
    const future = new Date(Date.now() + 100000);
    expect(isTrialExpired('trial', past)).toBe(true);
    expect(isTrialExpired('trial', future)).toBe(false);
    expect(isTrialExpired('trial', null)).toBe(false);
    expect(isTrialExpired('starter', past)).toBe(false);
  });
});

describe('syncSubscriptionToOrg', () => {
  it('updates an existing subscription row from the Stripe payload', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue({
      userId: 'u1',
      planStatus: 'active',
      cancelAtPeriodEnd: false
    });

    const result = await service.syncSubscriptionToOrg(
      sub({
        id: 'sub_1',
        customer: 'cus_1',
        status: 'active',
        trial_end: 1735689600,
        current_period_end: 1738368000,
        items: { data: [{ price: { id: 'price_scale' } }] }
      })
    );

    expect(result).toEqual({
      userId: 'u1',
      previousPlanStatus: 'active',
      nextPlanStatus: 'active',
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: false
    });
    expect(subRepo.updateByUserId).toHaveBeenCalledWith(
      'u1',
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

  it('folds trialing into active and clears trialEndsAt', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue({
      userId: 'u2',
      planStatus: 'active'
    });

    await service.syncSubscriptionToOrg(
      sub({
        customer: 'cus_2',
        status: 'trialing',
        trial_end: 1735689600,
        items: { data: [{ price: { id: 'price_solo' } }] }
      })
    );

    expect(subRepo.updateByUserId).toHaveBeenCalledWith(
      'u2',
      expect.objectContaining({ planStatus: 'active', trialEndsAt: null })
    );
  });

  it('persists cancel_at_period_end + cancel_at', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue({
      userId: 'u1',
      planStatus: 'active',
      cancelAtPeriodEnd: false
    });

    const result = await service.syncSubscriptionToOrg(
      sub({
        status: 'active',
        cancel_at_period_end: true,
        cancel_at: 1738368000,
        items: { data: [{ price: { id: 'price_solo' } }] }
      })
    );

    expect(result).toMatchObject({
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: true
    });
    expect(subRepo.updateByUserId).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        cancelAtPeriodEnd: true,
        cancelAt: new Date(1738368000 * 1000)
      })
    );
  });

  it('inserts a new subscription row when none exists for the target user', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue(null);
    subRepo.findByUserId.mockResolvedValue(null);

    const result = await service.syncSubscriptionToOrg(
      sub({
        id: 'sub_new',
        customer: 'cus_new',
        status: 'active',
        metadata: { userId: 'u_meta' },
        items: { data: [{ price: { id: 'price_scale' } }] }
      })
    );

    expect(result?.userId).toBe('u_meta');
    expect(subRepo.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'u_meta',
        plan: 'pro',
        stripeSubscriptionId: 'sub_new'
      })
    );
  });

  it('resolves the target user from org metadata when no customer row exists', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue(null);
    subRepo.findByUserId.mockResolvedValue(null);
    subRepo.findOwnerUserId.mockResolvedValue('owner_from_org');

    const result = await service.syncSubscriptionToOrg(
      sub({ customer: 'cus_x', metadata: { organizationId: 'org_1' } })
    );

    expect(subRepo.findOwnerUserId).toHaveBeenCalledWith('org_1');
    expect(result?.userId).toBe('owner_from_org');
  });

  it('returns null when the customer cannot be resolved to a user', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue(null);
    subRepo.findByUserId.mockResolvedValue(null);

    const result = await service.syncSubscriptionToOrg(
      sub({ customer: 'cus_unknown', metadata: {} })
    );

    expect(result).toBeNull();
    expect(subRepo.insert).not.toHaveBeenCalled();
    expect(subRepo.updateByUserId).not.toHaveBeenCalled();
  });
});

describe('applySubscriptionDeleted', () => {
  it('flips planStatus to canceled and clears cancel flags', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue({
      userId: 'u1',
      planStatus: 'active'
    });

    const result = await service.applySubscriptionDeleted(
      sub({ id: 'sub_1', customer: 'cus_1' })
    );

    expect(result).toEqual({ userId: 'u1' });
    expect(subRepo.updateByUserId).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        planStatus: 'canceled',
        stripeSubscriptionId: null,
        cancelAtPeriodEnd: false,
        cancelAt: null
      })
    );
  });

  it('returns null when no user resolves', async () => {
    const { service } = makeService();
    const result = await service.applySubscriptionDeleted(
      sub({ customer: 'cus_unknown', metadata: {} })
    );
    expect(result).toBeNull();
  });
});

describe('applyInvoicePaymentFailed', () => {
  it('flips planStatus to past_due', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue({
      userId: 'u1',
      planStatus: 'active'
    });

    const result = await service.applyInvoicePaymentFailed(
      invoice({ customer: 'cus_1' })
    );

    expect(result).toEqual({ userId: 'u1' });
    expect(subRepo.updateByUserId).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ planStatus: 'past_due' })
    );
  });

  it('returns null when the invoice has no customer', async () => {
    const { service } = makeService();
    const result = await service.applyInvoicePaymentFailed(
      invoice({ customer: null })
    );
    expect(result).toBeNull();
  });
});

describe('findUserIdByStripeCustomer', () => {
  it('returns the userId from the subscription row', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue({ userId: 'u9' });
    expect(await service.findUserIdByStripeCustomer('cus_9')).toBe('u9');
  });

  it('returns null when no row matches', async () => {
    const { service } = makeService();
    expect(await service.findUserIdByStripeCustomer('cus_none')).toBeNull();
  });
});

describe('dispatchBillingEmailsFromSync', () => {
  it('dispatches active when status transitions to active', async () => {
    const { service } = makeService();
    await service.dispatchBillingEmailsFromSync({
      userId: 'u1',
      previousPlanStatus: 'past_due',
      nextPlanStatus: 'active',
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: false
    });
    expect(mockTriggerTask).toHaveBeenCalledTimes(1);
    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'u1', kind: 'active' },
      expect.objectContaining({
        context: expect.objectContaining({ kind: 'active' })
      })
    );
  });

  it('does not dispatch active when already active', async () => {
    const { service } = makeService();
    await service.dispatchBillingEmailsFromSync({
      userId: 'u1',
      previousPlanStatus: 'active',
      nextPlanStatus: 'active',
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: false
    });
    expect(mockTriggerTask).not.toHaveBeenCalled();
  });

  it('dispatches past_due', async () => {
    const { service } = makeService();
    await service.dispatchBillingEmailsFromSync({
      userId: 'u2',
      previousPlanStatus: 'active',
      nextPlanStatus: 'past_due',
      previousCancelAtPeriodEnd: false,
      nextCancelAtPeriodEnd: false
    });
    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'u2', kind: 'past_due' },
      expect.anything()
    );
  });

  it('dispatches cancel_scheduled with cancelAt on false→true', async () => {
    const { service } = makeService();
    await service.dispatchBillingEmailsFromSync(
      {
        userId: 'u3',
        previousPlanStatus: 'active',
        nextPlanStatus: 'active',
        previousCancelAtPeriodEnd: false,
        nextCancelAtPeriodEnd: true
      },
      // biome-ignore lint/suspicious/noExplicitAny: partial subscription fixture
      { eventId: 'evt_1', subscription: { cancel_at: 1750000000 } as any }
    );
    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      {
        userId: 'u3',
        kind: 'cancel_scheduled',
        cancelAt: new Date(1750000000 * 1000).toISOString()
      },
      expect.objectContaining({
        context: expect.objectContaining({ eventId: 'evt_1' })
      })
    );
  });

  it('does not dispatch cancel_scheduled on resume (true→false)', async () => {
    const { service } = makeService();
    await service.dispatchBillingEmailsFromSync({
      userId: 'u4',
      previousPlanStatus: 'active',
      nextPlanStatus: 'active',
      previousCancelAtPeriodEnd: true,
      nextCancelAtPeriodEnd: false
    });
    expect(mockTriggerTask).not.toHaveBeenCalled();
  });

  it('fires both active AND cancel_scheduled when both transitions happen', async () => {
    const { service } = makeService();
    await service.dispatchBillingEmailsFromSync(
      {
        userId: 'u7',
        previousPlanStatus: 'past_due',
        nextPlanStatus: 'active',
        previousCancelAtPeriodEnd: false,
        nextCancelAtPeriodEnd: true
      },
      // biome-ignore lint/suspicious/noExplicitAny: partial subscription fixture
      { subscription: { cancel_at: 1750000000 } as any }
    );
    expect(mockTriggerTask).toHaveBeenCalledTimes(2);
    const kinds = mockTriggerTask.mock.calls.map(
      (call) => (call[1] as { kind: string }).kind
    );
    expect(kinds).toEqual(
      expect.arrayContaining(['active', 'cancel_scheduled'])
    );
  });
});

describe('processEvent', () => {
  it('on subscription.updated: syncs then dispatches with eventId + subscription', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue({
      userId: 'u1',
      planStatus: 'past_due',
      cancelAtPeriodEnd: false
    });
    const subscription = sub({ customer: 'cus_1', status: 'active' });

    await service.processEvent({
      id: 'evt_1',
      type: 'customer.subscription.updated',
      data: { object: subscription }
      // biome-ignore lint/suspicious/noExplicitAny: partial event fixture
    } as any);

    // past_due -> active triggers the active email
    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'u1', kind: 'active' },
      expect.objectContaining({
        context: expect.objectContaining({ eventId: 'evt_1' })
      })
    );
  });

  it('on subscription.updated: skips dispatch when sync returns null', async () => {
    const { service } = makeService();
    await service.processEvent({
      id: 'evt_2',
      type: 'customer.subscription.updated',
      data: { object: sub({ customer: 'cus_unknown', metadata: {} }) }
      // biome-ignore lint/suspicious/noExplicitAny: partial event fixture
    } as any);
    expect(mockTriggerTask).not.toHaveBeenCalled();
  });

  it('on subscription.deleted: triggers canceled email', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue({
      userId: 'u2',
      planStatus: 'active'
    });
    await service.processEvent({
      id: 'evt_del',
      type: 'customer.subscription.deleted',
      data: { object: sub({ customer: 'cus_1' }) }
      // biome-ignore lint/suspicious/noExplicitAny: partial event fixture
    } as any);
    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'u2', kind: 'canceled' },
      expect.objectContaining({
        context: expect.objectContaining({
          kind: 'canceled',
          eventId: 'evt_del'
        })
      })
    );
  });

  it('on invoice.payment_failed: triggers past_due email', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue({
      userId: 'u3',
      planStatus: 'active'
    });
    await service.processEvent({
      id: 'evt_inv',
      type: 'invoice.payment_failed',
      data: { object: { id: 'in_1', customer: 'cus_1' } }
      // biome-ignore lint/suspicious/noExplicitAny: partial event fixture
    } as any);
    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'u3', kind: 'past_due' },
      expect.anything()
    );
  });

  it('on charge.failed authentication_required: triggers failed_auth email', async () => {
    const { service, subRepo } = makeService();
    subRepo.findByStripeCustomerId.mockResolvedValue({ userId: 'u5' });
    await service.processEvent({
      id: 'evt_charge',
      type: 'charge.failed',
      data: {
        object: {
          failure_code: 'authentication_required',
          customer: 'cus_5',
          outcome: null
        }
      }
      // biome-ignore lint/suspicious/noExplicitAny: partial event fixture
    } as any);
    expect(mockTriggerTask).toHaveBeenCalledWith(
      'stripe-send-billing-email',
      { userId: 'u5', kind: 'failed_auth' },
      expect.objectContaining({
        context: expect.objectContaining({ kind: 'failed_auth' })
      })
    );
  });

  it('on charge.failed with an unrelated code: triggers nothing', async () => {
    const { service } = makeService();
    await service.processEvent({
      id: 'evt_charge_other',
      type: 'charge.failed',
      data: {
        object: {
          failure_code: 'expired_card',
          customer: 'cus_5',
          outcome: null
        }
      }
      // biome-ignore lint/suspicious/noExplicitAny: partial event fixture
    } as any);
    expect(mockTriggerTask).not.toHaveBeenCalled();
  });

  it('on invoice.payment_succeeded: no-op', async () => {
    const { service } = makeService();
    await service.processEvent({
      id: 'evt_pay',
      type: 'invoice.payment_succeeded',
      data: { object: {} }
      // biome-ignore lint/suspicious/noExplicitAny: partial event fixture
    } as any);
    expect(mockTriggerTask).not.toHaveBeenCalled();
  });

  it('on an unhandled event type: triggers nothing (recorded-only by the route)', async () => {
    const { service } = makeService();
    await service.processEvent({
      id: 'evt_x',
      type: 'customer.created',
      data: { object: {} }
      // biome-ignore lint/suspicious/noExplicitAny: partial event fixture
    } as any);
    expect(mockTriggerTask).not.toHaveBeenCalled();
  });
});

describe('getBillingState', () => {
  it('is active for a healthy paid subscription', async () => {
    const { service, subRepo } = makeService();
    subRepo.findOwnerUserId.mockResolvedValue('owner_1');
    subRepo.findByUserId.mockResolvedValue({
      plan: 'pro',
      planStatus: 'active',
      trialEndsAt: null
    });

    const state = await service.getBillingState('org_1');
    expect(state).toEqual({
      plan: 'pro',
      planStatus: 'active',
      trialEndsAt: null,
      isBillingInactive: false,
      isTrialExpired: false,
      active: true
    });
  });

  it('is inactive for a past_due subscription', async () => {
    const { service, subRepo } = makeService();
    subRepo.findOwnerUserId.mockResolvedValue('owner_1');
    subRepo.findByUserId.mockResolvedValue({
      plan: 'pro',
      planStatus: 'past_due',
      trialEndsAt: null
    });

    const state = await service.getBillingState('org_1');
    expect(state.isBillingInactive).toBe(true);
    expect(state.active).toBe(false);
  });

  it('is inactive for an expired trial', async () => {
    const { service, subRepo } = makeService();
    subRepo.findOwnerUserId.mockResolvedValue('owner_1');
    subRepo.findByUserId.mockResolvedValue({
      plan: 'trial',
      planStatus: 'active',
      trialEndsAt: new Date(Date.now() - 1000)
    });

    const state = await service.getBillingState('org_1');
    expect(state.isTrialExpired).toBe(true);
    expect(state.active).toBe(false);
  });

  it('defaults to active when the org has no owner/subscription', async () => {
    const { service } = makeService();
    const state = await service.getBillingState('org_empty');
    expect(state).toEqual({
      plan: null,
      planStatus: null,
      trialEndsAt: null,
      isBillingInactive: false,
      isTrialExpired: false,
      active: true
    });
  });
});
