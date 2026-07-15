import { Elysia } from 'elysia';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Route-level tests for the Billing module, exercised via
 * `app.handle(new Request(...))` against a minimal app that wires the real
 * global error handler + the module, with the service factory, the Stripe
 * primitives, and Better Auth all mocked at the boundary. The webhook signature
 * verification is mocked here to assert the response contract (400/200/500);
 * raw-body integrity + real signatures are proven in the integration suite.
 */
const mockBillingService = {
  wasEventProcessed: vi.fn(),
  processEvent: vi.fn(),
  recordProcessedStripeEvent: vi.fn(),
  syncSubscriptionToOrg: vi.fn(),
  dispatchBillingEmailsFromSync: vi.fn(),
  getBillingState: vi.fn()
};
const mockSubscriptionService = {
  resolveBillingOrgIdForUser: vi.fn(),
  getSubscriptionByUserId: vi.fn()
};

const mockGetSession = vi.fn();
const mockCreateHostedCheckoutSession = vi.fn();
const mockCreateBillingPortalSession = vi.fn();
const mockUpdateSubscriptionPlan = vi.fn();
const mockGetSubscriptionIdForUser = vi.fn();
const mockVerifyAndParse = vi.fn();
const subscriptionsUpdate = vi.fn();

class StripeSignatureVerificationErrorMock extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StripeSignatureVerificationError';
  }
}

vi.mock('../factory', () => ({
  getBillingService: () => mockBillingService,
  getSubscriptionService: () => mockSubscriptionService
}));

vi.mock('../stripe', () => ({
  createHostedCheckoutSession: (...args: unknown[]) =>
    mockCreateHostedCheckoutSession(...args),
  createBillingPortalSession: (...args: unknown[]) =>
    mockCreateBillingPortalSession(...args),
  updateSubscriptionPlan: (...args: unknown[]) =>
    mockUpdateSubscriptionPlan(...args),
  getSubscriptionIdForUser: (...args: unknown[]) =>
    mockGetSubscriptionIdForUser(...args),
  getStripeClient: () => ({
    subscriptions: {
      update: (...args: unknown[]) => subscriptionsUpdate(...args)
    }
  }),
  verifyAndParse: (...args: unknown[]) => mockVerifyAndParse(...args),
  StripeSignatureVerificationError: StripeSignatureVerificationErrorMock
}));

vi.mock('../../auth/auth', () => ({
  auth: {
    api: {
      getSession: (...args: unknown[]) => mockGetSession(...args)
    }
  }
}));

const { billingModule } = await import('../index');
const { errorHandler } = await import('../../../lib/error-handler');

const app = new Elysia().use(errorHandler).use(billingModule);

function req(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
  rawBody?: string
) {
  return app.handle(
    new Request(`http://localhost${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...headers },
      body:
        rawBody !== undefined
          ? rawBody
          : body === undefined
            ? undefined
            : JSON.stringify(body)
    })
  );
}

function sessionWithRole(role: string | undefined = 'user') {
  return { user: { id: 'user_1', role }, session: {} };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetSession.mockResolvedValue(null);
  mockBillingService.wasEventProcessed.mockResolvedValue(false);
  mockBillingService.recordProcessedStripeEvent.mockResolvedValue(undefined);
  mockBillingService.processEvent.mockResolvedValue(undefined);
});

// ---------------------------------------------------------------------------
describe('POST /api/stripe/checkout', () => {
  it('returns 401 without a session', async () => {
    const res = await req('POST', '/api/stripe/checkout', {
      planId: 'starter'
    });
    expect(res.status).toBe(401);
    expect((await res.json()).error).toBe('unauthorized');
    expect(mockCreateHostedCheckoutSession).not.toHaveBeenCalled();
  });

  it('returns 400 with the full issues array for an invalid planId', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    const res = await req('POST', '/api/stripe/checkout', { planId: 'bogus' });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(Array.isArray(body.error)).toBe(true);
    expect(body.error[0]).toHaveProperty('message');
    expect(body.error[0]).toHaveProperty('path');
  });

  it('returns 400 plan_not_purchasable for trial', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    const res = await req('POST', '/api/stripe/checkout', { planId: 'trial' });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('plan_not_purchasable');
    expect(mockCreateHostedCheckoutSession).not.toHaveBeenCalled();
  });

  it('returns 400 plan_not_purchasable for enterprise', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    const res = await req('POST', '/api/stripe/checkout', {
      planId: 'enterprise'
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('plan_not_purchasable');
  });

  it('creates a hosted checkout session with the billing success/cancel urls', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockCreateHostedCheckoutSession.mockResolvedValue({
      url: 'https://checkout.stripe.com/c/pay/cs_xxx',
      sessionId: 'cs_xxx'
    });
    const res = await req('POST', '/api/stripe/checkout', {
      planId: 'starter'
    });
    expect(res.status).toBe(200);
    expect((await res.json()).url).toBe(
      'https://checkout.stripe.com/c/pay/cs_xxx'
    );
    expect(mockCreateHostedCheckoutSession).toHaveBeenCalledWith({
      userId: 'user_1',
      planId: 'starter',
      successUrl:
        'http://localhost:2609/admin/billing?session_id={CHECKOUT_SESSION_ID}',
      cancelUrl: 'http://localhost:2609/admin/billing'
    });
  });

  it('returns 500 checkout_failed when Stripe throws', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockCreateHostedCheckoutSession.mockRejectedValue(new Error('stripe down'));
    const res = await req('POST', '/api/stripe/checkout', {
      planId: 'starter'
    });
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe('checkout_failed');
  });
});

// ---------------------------------------------------------------------------
describe('POST /api/stripe/portal', () => {
  it('returns 401 without a session', async () => {
    const res = await req('POST', '/api/stripe/portal', {});
    expect(res.status).toBe(401);
  });

  it('returns the portal url with the default returnUrl', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockCreateBillingPortalSession.mockResolvedValue({
      url: 'https://billing.stripe.com/p/session/x'
    });
    const res = await req('POST', '/api/stripe/portal', {});
    expect(res.status).toBe(200);
    expect((await res.json()).url).toBe(
      'https://billing.stripe.com/p/session/x'
    );
    expect(mockCreateBillingPortalSession).toHaveBeenCalledWith({
      userId: 'user_1',
      returnUrl: 'http://localhost:2609/admin/billing'
    });
  });

  it('returns 400 with issues when returnUrl is not a url', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    const res = await req('POST', '/api/stripe/portal', {
      returnUrl: 'not-a-url'
    });
    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
  });

  it('returns 500 portal_failed when Stripe throws', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockCreateBillingPortalSession.mockRejectedValue(new Error('down'));
    const res = await req('POST', '/api/stripe/portal', {});
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe('portal_failed');
  });
});

// ---------------------------------------------------------------------------
describe('POST /api/stripe/subscription', () => {
  it('returns 401 without a session', async () => {
    const res = await req('POST', '/api/stripe/subscription', {
      planId: 'pro'
    });
    expect(res.status).toBe(401);
  });

  it('returns 400 no_active_organization when the user has no billing org', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockSubscriptionService.resolveBillingOrgIdForUser.mockResolvedValue(null);
    const res = await req('POST', '/api/stripe/subscription', {
      planId: 'pro'
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('no_active_organization');
  });

  it('returns 400 (zod issues) for an invalid planId', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockSubscriptionService.resolveBillingOrgIdForUser.mockResolvedValue(
      'org_1'
    );
    const res = await req('POST', '/api/stripe/subscription', {
      planId: 'bogus'
    });
    expect(res.status).toBe(400);
    expect(Array.isArray((await res.json()).error)).toBe(true);
  });

  it('returns 400 plan_not_purchasable for enterprise', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockSubscriptionService.resolveBillingOrgIdForUser.mockResolvedValue(
      'org_1'
    );
    const res = await req('POST', '/api/stripe/subscription', {
      planId: 'enterprise'
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('plan_not_purchasable');
    expect(mockUpdateSubscriptionPlan).not.toHaveBeenCalled();
  });

  it('returns 400 already_on_plan when the target equals the current plan', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockSubscriptionService.resolveBillingOrgIdForUser.mockResolvedValue(
      'org_1'
    );
    mockSubscriptionService.getSubscriptionByUserId.mockResolvedValue({
      plan: 'pro'
    });
    const res = await req('POST', '/api/stripe/subscription', {
      planId: 'pro'
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('already_on_plan');
    expect(mockUpdateSubscriptionPlan).not.toHaveBeenCalled();
  });

  it('happy path: calls updateSubscriptionPlan and returns 200', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockSubscriptionService.resolveBillingOrgIdForUser.mockResolvedValue(
      'org_1'
    );
    mockSubscriptionService.getSubscriptionByUserId.mockResolvedValue({
      plan: 'starter'
    });
    mockUpdateSubscriptionPlan.mockResolvedValue({ subscriptionId: 'sub_xxx' });
    const res = await req('POST', '/api/stripe/subscription', {
      planId: 'pro'
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      planId: 'pro',
      subscriptionId: 'sub_xxx'
    });
    expect(mockUpdateSubscriptionPlan).toHaveBeenCalledWith({
      orgId: 'org_1',
      planId: 'pro'
    });
  });

  it('returns 500 subscription_update_failed when the helper throws', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockSubscriptionService.resolveBillingOrgIdForUser.mockResolvedValue(
      'org_1'
    );
    mockSubscriptionService.getSubscriptionByUserId.mockResolvedValue({
      plan: 'starter'
    });
    mockUpdateSubscriptionPlan.mockRejectedValue(new Error('stripe down'));
    const res = await req('POST', '/api/stripe/subscription', {
      planId: 'pro'
    });
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe('subscription_update_failed');
  });
});

// ---------------------------------------------------------------------------
describe('POST /api/stripe/cancel', () => {
  it('returns 401 without a session', async () => {
    const res = await req('POST', '/api/stripe/cancel');
    expect(res.status).toBe(401);
  });

  it('returns 403 forbidden when the role lacks update Settings', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole('norole'));
    const res = await req('POST', '/api/stripe/cancel');
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('forbidden');
    expect(mockGetSubscriptionIdForUser).not.toHaveBeenCalled();
  });

  it('returns 400 no_subscription when the user has none', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockGetSubscriptionIdForUser.mockResolvedValue(null);
    const res = await req('POST', '/api/stripe/cancel');
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('no_subscription');
    expect(subscriptionsUpdate).not.toHaveBeenCalled();
  });

  it('cancels, syncs inline, dispatches, and returns accessUntil from items', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockGetSubscriptionIdForUser.mockResolvedValue('sub_123');
    subscriptionsUpdate.mockResolvedValue({
      items: { data: [{ current_period_end: 1700000000 }] }
    });
    mockBillingService.syncSubscriptionToOrg.mockResolvedValue({
      userId: 'user_1',
      nextCancelAtPeriodEnd: true
    });
    const res = await req('POST', '/api/stripe/cancel');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, accessUntil: 1700000000 });
    expect(subscriptionsUpdate).toHaveBeenCalledWith('sub_123', {
      cancel_at_period_end: true
    });
    // cache-invalidation rule: sync runs inline BEFORE responding
    expect(mockBillingService.syncSubscriptionToOrg).toHaveBeenCalled();
    expect(
      mockBillingService.dispatchBillingEmailsFromSync
    ).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'user_1' }),
      expect.objectContaining({ subscription: expect.any(Object) })
    );
  });

  it('falls back to cancel_at when no item period end is present', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockGetSubscriptionIdForUser.mockResolvedValue('sub_123');
    subscriptionsUpdate.mockResolvedValue({ cancel_at: 1700000000 });
    mockBillingService.syncSubscriptionToOrg.mockResolvedValue(null);
    const res = await req('POST', '/api/stripe/cancel');
    expect(res.status).toBe(200);
    expect((await res.json()).accessUntil).toBe(1700000000);
  });

  it('returns 500 cancel_failed when Stripe throws', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockGetSubscriptionIdForUser.mockResolvedValue('sub_123');
    subscriptionsUpdate.mockRejectedValue(new Error('stripe down'));
    const res = await req('POST', '/api/stripe/cancel');
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe('cancel_failed');
  });
});

// ---------------------------------------------------------------------------
describe('POST /api/stripe/resume', () => {
  it('returns 403 forbidden when the role lacks update Settings', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole('norole'));
    const res = await req('POST', '/api/stripe/resume');
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('forbidden');
  });

  it('returns 400 no_subscription when the user has none', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockGetSubscriptionIdForUser.mockResolvedValue(null);
    const res = await req('POST', '/api/stripe/resume');
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('no_subscription');
  });

  it('resumes, syncs inline, and returns ok', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockGetSubscriptionIdForUser.mockResolvedValue('sub_123');
    subscriptionsUpdate.mockResolvedValue({});
    mockBillingService.syncSubscriptionToOrg.mockResolvedValue(null);
    const res = await req('POST', '/api/stripe/resume');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(subscriptionsUpdate).toHaveBeenCalledWith('sub_123', {
      cancel_at_period_end: false
    });
    expect(mockBillingService.syncSubscriptionToOrg).toHaveBeenCalled();
  });

  it('returns 500 resume_failed when Stripe throws', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockGetSubscriptionIdForUser.mockResolvedValue('sub_123');
    subscriptionsUpdate.mockRejectedValue(new Error('stripe down'));
    const res = await req('POST', '/api/stripe/resume');
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe('resume_failed');
  });
});

// ---------------------------------------------------------------------------
describe('POST /api/stripe/webhook', () => {
  it('returns 400 invalid_signature when verification fails', async () => {
    mockVerifyAndParse.mockRejectedValue(
      new StripeSignatureVerificationErrorMock('bad sig')
    );
    const res = await req(
      'POST',
      '/api/stripe/webhook',
      undefined,
      { 'stripe-signature': 'sig' },
      '{}'
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('invalid_signature');
  });

  it('returns 400 parse_failed for a non-signature error', async () => {
    mockVerifyAndParse.mockRejectedValue(new Error('not json'));
    const res = await req(
      'POST',
      '/api/stripe/webhook',
      undefined,
      { 'stripe-signature': 'sig' },
      '{}'
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('parse_failed');
  });

  it('short-circuits with duplicate status without processing/recording', async () => {
    mockVerifyAndParse.mockResolvedValue({
      id: 'evt_dup',
      type: 'customer.subscription.updated'
    });
    mockBillingService.wasEventProcessed.mockResolvedValue(true);
    const res = await req(
      'POST',
      '/api/stripe/webhook',
      undefined,
      { 'stripe-signature': 'sig' },
      '{}'
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true, status: 'duplicate' });
    expect(mockBillingService.processEvent).not.toHaveBeenCalled();
    expect(
      mockBillingService.recordProcessedStripeEvent
    ).not.toHaveBeenCalled();
  });

  it('processes then records the event and returns received:true', async () => {
    mockVerifyAndParse.mockResolvedValue({
      id: 'evt_1',
      type: 'customer.subscription.updated'
    });
    const res = await req(
      'POST',
      '/api/stripe/webhook',
      undefined,
      { 'stripe-signature': 'sig' },
      '{}'
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true });
    expect(mockBillingService.processEvent).toHaveBeenCalled();
    expect(mockBillingService.recordProcessedStripeEvent).toHaveBeenCalledWith(
      'evt_1',
      'customer.subscription.updated'
    );
  });

  it('returns 500 process_failed WITHOUT recording when processing throws', async () => {
    mockVerifyAndParse.mockResolvedValue({
      id: 'evt_boom',
      type: 'customer.subscription.updated'
    });
    mockBillingService.processEvent.mockRejectedValue(new Error('db down'));
    const res = await req(
      'POST',
      '/api/stripe/webhook',
      undefined,
      { 'stripe-signature': 'sig' },
      '{}'
    );
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe('process_failed');
    expect(body.eventId).toBe('evt_boom');
    expect(
      mockBillingService.recordProcessedStripeEvent
    ).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
describe('GET /api/organizations/:id/billing-state', () => {
  it('returns 401 without a session', async () => {
    const res = await req('GET', '/api/organizations/org_1/billing-state');
    expect(res.status).toBe(401);
    expect(mockBillingService.getBillingState).not.toHaveBeenCalled();
  });

  it('returns the billing state for the org', async () => {
    mockGetSession.mockResolvedValue(sessionWithRole());
    mockBillingService.getBillingState.mockResolvedValue({
      plan: 'pro',
      planStatus: 'active',
      trialEndsAt: null,
      isBillingInactive: false,
      isTrialExpired: false,
      active: true
    });
    const res = await req('GET', '/api/organizations/org_1/billing-state');
    expect(res.status).toBe(200);
    expect((await res.json()).active).toBe(true);
    expect(mockBillingService.getBillingState).toHaveBeenCalledWith('org_1');
  });
});
