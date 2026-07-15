import { db, schema, subscriptions } from '@repo/db';
import { eq } from 'drizzle-orm';
import { Elysia } from 'elysia';
import Stripe from 'stripe';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '@/env';
import { errorHandler } from '../../../lib/error-handler';
import { BillingService } from '../billing-service';
import { billingModule } from '../index';
import { StripeEventRepository } from '../stripe-event-repository';
import { SubscriptionRepository } from '../subscription-repository';

/**
 * Integration tests for the Billing module against a real Postgres (Docker,
 * port 5556). Covers: `syncSubscriptionToOrg` persistence, the `stripe_event`
 * idempotency PK, and — the #1 technical risk — RAW BODY integrity through the
 * real Elysia webhook route with a genuine Stripe signature (a tampered body
 * MUST fail verification with 400).
 */
const repo = new SubscriptionRepository(db);
const eventRepo = new StripeEventRepository(db);
const billing = new BillingService(repo, eventRepo);

const app = new Elysia().use(errorHandler).use(billingModule);

// Real Stripe SDK — used ONLY for offline HMAC signing (no network). The async
// crypto variants are required under both Bun (production) and Node (vitest).
const stripe = new Stripe(env.PAYMENT_PROVIDER_SECRET_KEY, {
  apiVersion: '2026-04-22.dahlia',
  typescript: true
});

async function resetDb() {
  await db.delete(schema.stripeEvents);
  await db.delete(subscriptions);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
}

async function seedUser(id: string, email: string) {
  await db.insert(schema.users).values({ id, name: `User ${id}`, email });
}

async function seedSubscription(values: {
  id: string;
  userId: string;
  stripeCustomerId?: string;
  plan?: string;
  planStatus?: string;
}) {
  await db.insert(subscriptions).values({
    id: values.id,
    userId: values.userId,
    plan: values.plan ?? 'trial',
    planStatus: values.planStatus ?? 'active',
    stripeCustomerId: values.stripeCustomerId,
    billingCurrency: 'usd',
    updatedAt: new Date()
  });
}

// biome-ignore lint/suspicious/noExplicitAny: partial Stripe subscription fixture
function stripeSub(overrides: Record<string, unknown>): any {
  return {
    id: 'sub_live',
    customer: 'cus_live',
    status: 'active',
    trial_end: null,
    items: { data: [{ price: { id: 'price_scale' } }] },
    metadata: {},
    ...overrides
  };
}

beforeAll(resetDb);
afterAll(resetDb);
beforeEach(resetDb);

describe('BillingService.syncSubscriptionToOrg (integration)', () => {
  it('updates the subscription row from a Stripe payload matched by customer id', async () => {
    await seedUser('u_sync', 'sync@example.com');
    await seedSubscription({
      id: 'subrow_sync',
      userId: 'u_sync',
      stripeCustomerId: 'cus_live'
    });

    const result = await billing.syncSubscriptionToOrg(
      stripeSub({
        id: 'sub_live_1',
        customer: 'cus_live',
        status: 'active',
        cancel_at_period_end: true,
        cancel_at: 1738368000,
        current_period_end: 1738368000,
        items: { data: [{ price: { id: 'price_scale' } }] }
      })
    );

    expect(result?.userId).toBe('u_sync');
    expect(result?.nextCancelAtPeriodEnd).toBe(true);

    const [row] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, 'u_sync'));
    expect(row.planStatus).toBe('active');
    expect(row.stripeSubscriptionId).toBe('sub_live_1');
    expect(row.plan).toBe('pro'); // price_scale resolves to pro via env
    expect(row.cancelAtPeriodEnd).toBe(true);
    expect(row.cancelAt).toEqual(new Date(1738368000 * 1000));
  });

  it('returns null when the Stripe customer cannot be resolved to a user', async () => {
    const result = await billing.syncSubscriptionToOrg(
      stripeSub({ customer: 'cus_orphan', metadata: {} })
    );
    expect(result).toBeNull();
  });
});

describe('stripe_event idempotency PK (integration)', () => {
  it('records an event once and reports it as processed', async () => {
    expect(await eventRepo.exists('evt_idem')).toBe(false);
    await eventRepo.record('evt_idem', 'customer.subscription.updated');
    expect(await eventRepo.exists('evt_idem')).toBe(true);
  });

  it('is a no-op on a duplicate insert (onConflictDoNothing)', async () => {
    await eventRepo.record('evt_dup', 'invoice.payment_failed');
    // second call must not throw despite the PK conflict
    await eventRepo.record('evt_dup', 'invoice.payment_failed');
    expect(await eventRepo.exists('evt_dup')).toBe(true);
  });
});

describe('POST /api/stripe/webhook raw-body integrity (integration)', () => {
  const payload = JSON.stringify({
    id: 'evt_live_raw',
    type: 'customer.created',
    data: { object: { id: 'cus_x' } }
  });

  async function signedRequest(body: string, signature: string) {
    return app.handle(
      new Request('http://localhost/api/stripe/webhook', {
        method: 'POST',
        headers: { 'stripe-signature': signature },
        body
      })
    );
  }

  it('verifies a genuine signature over the exact raw bytes and records the event', async () => {
    const signature = await stripe.webhooks.generateTestHeaderStringAsync({
      payload,
      secret: env.PAYMENT_PROVIDER_WEBHOOK_SECRET
    });

    const res = await signedRequest(payload, signature);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true });
    // The unhandled event type is recorded (idempotency ledger).
    expect(await eventRepo.exists('evt_live_raw')).toBe(true);
  });

  it('short-circuits a re-delivered event as duplicate (idempotency PK)', async () => {
    const signature = await stripe.webhooks.generateTestHeaderStringAsync({
      payload,
      secret: env.PAYMENT_PROVIDER_WEBHOOK_SECRET
    });

    const first = await signedRequest(payload, signature);
    expect(first.status).toBe(200);
    expect(await first.json()).toEqual({ received: true });

    const second = await signedRequest(payload, signature);
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual({
      received: true,
      status: 'duplicate'
    });
  });

  it('rejects a tampered body with 400 invalid_signature (Elysia never corrupts the raw bytes)', async () => {
    const signature = await stripe.webhooks.generateTestHeaderStringAsync({
      payload,
      secret: env.PAYMENT_PROVIDER_WEBHOOK_SECRET
    });

    // Same signature, one extra byte on the body → HMAC must not match.
    const res = await signedRequest(`${payload} `, signature);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('invalid_signature');
  });

  it('rejects a missing signature header with 400 invalid_signature', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/stripe/webhook', {
        method: 'POST',
        body: payload
      })
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('invalid_signature');
  });
});

describe('BillingService.getBillingState (integration)', () => {
  it('resolves the org owner subscription and reports active', async () => {
    await seedUser('u_owner', 'owner@example.com');
    await db.insert(schema.organizations).values({
      id: 'org_bs',
      name: 'BS Org',
      slug: 'bs-org'
    });
    await db.insert(schema.members).values({
      id: 'mem_bs',
      organizationId: 'org_bs',
      userId: 'u_owner',
      role: 'owner'
    });
    await seedSubscription({
      id: 'subrow_bs',
      userId: 'u_owner',
      plan: 'pro',
      planStatus: 'active'
    });

    const state = await billing.getBillingState('org_bs');
    expect(state).toMatchObject({
      plan: 'pro',
      planStatus: 'active',
      isBillingInactive: false,
      isTrialExpired: false,
      active: true
    });
  });
});
