import {
  type Currency,
  PLAN_IDS,
  type PlanId,
  PUBLIC_PLAN_IDS,
  PURCHASABLE_PLAN_IDS,
  type PurchasablePlanId
} from '@repo/contracts/plans';
import { createLoggerClient } from '@repo/logger';
import { Elysia } from 'elysia';
import type Stripe from 'stripe';
import { z } from 'zod';
import { env } from '../../../env';
import { requireAbility, requireSession } from '../../lib/guards';
import { getBillingService, getSubscriptionService } from './factory';
import {
  type FormattedPrice,
  fetchPlanPrice
} from './plans/stripe-price-fetcher';
import {
  createBillingPortalSession,
  createHostedCheckoutSession,
  getDefaultPaymentMethod,
  getLatestFailedInvoice,
  getStripeClient,
  getSubscriptionIdForUser,
  StripeSignatureVerificationError,
  updateSubscriptionPlan,
  verifyAndParse
} from './stripe';

/**
 * Billing module routes — a 1:1 port of `apps/web-app/app/api/stripe/**` plus
 * the `GET /api/organizations/:id/billing-state` read that replaces the data
 * half of the legacy `requireBillingActive` gate.
 *
 * GUARD MAPPING (matches Tasks 10-12): the legacy Next routes call
 * `requireSession('/admin')`, which REDIRECTS unauthenticated requests. The
 * backend equivalent throws `UnauthorizedError` → 401 (there is no server-side
 * redirect for an API). `cancel`/`resume` additionally require the `update`
 * `Settings` ability → `requireAbility` throws `ForbiddenError` → 403
 * `{ error: 'forbidden' }`, matching the legacy body exactly.
 *
 * The subscription route re-derives the active org id + current plan via
 * `SubscriptionService` (the backend session is the RAW Better Auth session, not
 * the web-app's enriched `session.organization`).
 *
 * cancel/resume call Stripe and then `syncSubscriptionToOrg(sub)` INLINE before
 * responding (cache-invalidation rule) so the next read sees the new state.
 */
const logger = createLoggerClient('billing-routes');

const planBodySchema = z.object({
  planId: z.enum(PLAN_IDS)
});

const portalBodySchema = z.object({
  returnUrl: z.url().optional()
});

const PURCHASABLE_SET = new Set<string>(PURCHASABLE_PLAN_IDS);

interface ErrorWithStatus {
  status?: number;
  code?: string;
  message?: string;
}

function _describeError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    const e = error as Error & ErrorWithStatus;
    return {
      name: e.name,
      message: e.message,
      status: e.status,
      code: e.code,
      stack: e.stack?.split('\n').slice(0, 4).join('\n')
    };
  }
  return { value: String(error) };
}

export const billingRoutes = new Elysia()
  // --- POST /api/stripe/checkout -------------------------------------------
  .post(
    '/api/stripe/checkout',
    async ({ body, request, set }) => {
      const session = await requireSession(request.headers);

      const parsed = planBodySchema.safeParse(body);
      if (!parsed.success) {
        set.status = 400;
        return { error: parsed.error.issues };
      }

      if (!PURCHASABLE_SET.has(parsed.data.planId)) {
        set.status = 400;
        return { error: 'plan_not_purchasable' };
      }

      const planId = parsed.data.planId as PurchasablePlanId;
      const billingPath = '/admin/billing';
      const successUrl = `${env.WEBSITE_URL}${billingPath}?session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = `${env.WEBSITE_URL}${billingPath}`;

      try {
        return await createHostedCheckoutSession({
          userId: session.user.id,
          planId,
          successUrl,
          cancelUrl
        });
      } catch (error) {
        logger.error('Failed to create checkout session', {
          userId: session.user.id,
          planId,
          error: error instanceof Error ? error.message : String(error)
        });
        set.status = 500;
        return { error: 'checkout_failed' };
      }
    },
    { parse: 'json' }
  )
  // --- POST /api/stripe/portal ---------------------------------------------
  .post(
    '/api/stripe/portal',
    async ({ body, request, set }) => {
      const session = await requireSession(request.headers);

      const parsed = portalBodySchema.safeParse(body ?? {});
      if (!parsed.success) {
        set.status = 400;
        return { error: parsed.error.issues };
      }

      const returnUrl =
        parsed.data.returnUrl ?? `${env.WEBSITE_URL}/admin/billing`;

      try {
        return await createBillingPortalSession({
          userId: session.user.id,
          returnUrl
        });
      } catch (error) {
        logger.error('Failed to create portal session', {
          userId: session.user.id,
          error: error instanceof Error ? error.message : String(error)
        });
        set.status = 500;
        return { error: 'portal_failed' };
      }
    },
    { parse: 'json' }
  )
  // --- POST /api/stripe/subscription ---------------------------------------
  .post(
    '/api/stripe/subscription',
    async ({ body, request, set }) => {
      const session = await requireSession(request.headers);
      const service = getSubscriptionService();

      const orgId = await service.resolveBillingOrgIdForUser(session.user.id);
      if (!orgId) {
        set.status = 400;
        return { error: 'no_active_organization' };
      }

      const parsed = planBodySchema.safeParse(body);
      if (!parsed.success) {
        set.status = 400;
        return { error: parsed.error.issues };
      }

      if (!PURCHASABLE_SET.has(parsed.data.planId)) {
        set.status = 400;
        return { error: 'plan_not_purchasable' };
      }

      const currentSub = await service.getSubscriptionByUserId(session.user.id);
      const currentPlan = currentSub?.plan ?? 'trial';
      if (parsed.data.planId === currentPlan) {
        set.status = 400;
        return { error: 'already_on_plan' };
      }

      const planId = parsed.data.planId as PurchasablePlanId;

      try {
        const result = await updateSubscriptionPlan({ orgId, planId });
        return { ok: true, planId, ...result };
      } catch (error) {
        logger.error('Failed to update subscription plan', {
          orgId,
          planId,
          error: error instanceof Error ? error.message : String(error)
        });
        set.status = 500;
        return { error: 'subscription_update_failed' };
      }
    },
    { parse: 'json' }
  )
  // --- POST /api/stripe/cancel ---------------------------------------------
  .post('/api/stripe/cancel', async ({ request, set }) => {
    const session = await requireAbility(request.headers, 'update', 'Settings');

    const subId = await getSubscriptionIdForUser(session.user.id);
    if (!subId) {
      set.status = 400;
      return { error: 'no_subscription' };
    }

    try {
      const stripe = getStripeClient();
      const sub = await stripe.subscriptions.update(subId, {
        cancel_at_period_end: true
      });
      const billing = getBillingService();
      const syncResult = await billing.syncSubscriptionToOrg(sub);
      if (syncResult) {
        await billing.dispatchBillingEmailsFromSync(syncResult, {
          subscription: sub
        });
      }
      const accessUntil =
        sub.items?.data?.[0]?.current_period_end ?? sub.cancel_at ?? null;
      return { ok: true, accessUntil };
    } catch (error) {
      logger.error('Failed to cancel subscription', {
        userId: session.user.id,
        subscriptionId: subId,
        error: error instanceof Error ? error.message : String(error)
      });
      set.status = 500;
      return { error: 'cancel_failed' };
    }
  })
  // --- POST /api/stripe/resume ---------------------------------------------
  .post('/api/stripe/resume', async ({ request, set }) => {
    const session = await requireAbility(request.headers, 'update', 'Settings');

    const subId = await getSubscriptionIdForUser(session.user.id);
    if (!subId) {
      set.status = 400;
      return { error: 'no_subscription' };
    }

    try {
      const stripe = getStripeClient();
      const sub = await stripe.subscriptions.update(subId, {
        cancel_at_period_end: false
      });
      await getBillingService().syncSubscriptionToOrg(sub);
      return { ok: true };
    } catch (error) {
      logger.error('Failed to resume subscription', {
        userId: session.user.id,
        subscriptionId: subId,
        error: error instanceof Error ? error.message : String(error)
      });
      set.status = 500;
      return { error: 'resume_failed' };
    }
  })
  // --- POST /api/stripe/webhook (RAW BODY — never parse) --------------------
  .post(
    '/api/stripe/webhook',
    async ({ request, set }) => {
      const rawBody = await request.text();
      const signature = request.headers.get('stripe-signature');

      let event: Stripe.Event;
      try {
        event = await verifyAndParse({ rawBody, signature });
      } catch (error) {
        if (error instanceof StripeSignatureVerificationError) {
          logger.warn('Stripe webhook signature failed', _describeError(error));
          set.status = 400;
          return { error: 'invalid_signature' };
        }
        logger.error(
          'Stripe webhook parse failed (non-signature)',
          _describeError(error)
        );
        set.status = 400;
        return { error: 'parse_failed' };
      }

      const billing = getBillingService();

      if (await billing.wasEventProcessed(event.id)) {
        return { received: true, status: 'duplicate' };
      }

      try {
        await billing.processEvent(event);
        await billing.recordProcessedStripeEvent(event.id, event.type);
      } catch (error) {
        logger.error('Failed to process Stripe event', {
          eventId: event.id,
          eventType: event.type,
          ..._describeError(error)
        });
        set.status = 500;
        return { error: 'process_failed', eventId: event.id };
      }

      logger.info('Stripe webhook processed', {
        eventId: event.id,
        eventType: event.type
      });

      return { received: true };
    },
    { parse: 'none' }
  )
  // --- GET /api/organizations/:id/billing-state ----------------------------
  .get('/api/organizations/:id/billing-state', async ({ params, request }) => {
    await requireSession(request.headers);
    return getBillingService().getBillingState(params.id);
  })
  // --- GET /api/billing/overview -------------------------------------------
  // Composes the Stripe-backed reads the billing page needs (plan prices,
  // default payment method, latest failed invoice) so the frontend-only
  // web-app never runs the server Stripe SDK. The display currency is resolved
  // web-app-side from the request geo header and passed in as `currency`.
  .get('/api/billing/overview', async ({ query, request }) => {
    const session = await requireSession(request.headers);

    const displayCurrency = (query.currency ?? 'usd') as Currency;
    const currentCurrency = (query.currentCurrency ??
      displayCurrency) as Currency;
    const currentPlan = (query.currentPlan ?? 'starter') as PlanId;

    const [paymentMethod, failedInvoice, currentPlanPrice, ...publicPrices] =
      await Promise.all([
        getDefaultPaymentMethod(session.user.id),
        query.planStatus === 'past_due'
          ? getLatestFailedInvoice(session.user.id)
          : Promise.resolve(null),
        fetchPlanPrice(currentPlan, currentCurrency),
        ...PUBLIC_PLAN_IDS.map((id) => fetchPlanPrice(id, displayCurrency))
      ]);

    const prices: Record<string, FormattedPrice | null> = {};
    PUBLIC_PLAN_IDS.forEach((id, index) => {
      prices[id] = publicPrices[index] ?? null;
    });

    return { paymentMethod, failedInvoice, currentPlanPrice, prices };
  });
