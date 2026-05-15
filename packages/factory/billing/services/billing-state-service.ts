import { eq } from 'drizzle-orm';
import type Stripe from 'stripe';
import type { PlanId, PlanStatus } from '@/packages/factory/plans';
import { resolvePlanIdFromPriceId as _resolvePlanIdFromPriceId } from '@/packages/factory/plans/stripe-prices';
import {
  getOwnerUserIdForOrganization,
  getSubscriptionByStripeCustomerId,
  getSubscriptionByUserId,
  resolveBillingOrgIdForUser
} from '@/packages/factory/subscriptions/services/subscription-service';
import { db } from '@/packages/plugins/database/primary/client';
import { stripeEvents } from '@/packages/plugins/database/primary/schemas/stripe-events';
import { subscriptions } from '@/packages/plugins/database/primary/schemas/subscriptions';
import { createLoggerClient } from '@/packages/plugins/logger/logger';

const logger = createLoggerClient('billing-state');

export function mapStripeStatus(
  status: Stripe.Subscription.Status
): PlanStatus {
  switch (status) {
    case 'trialing':
    case 'active':
      return 'active';
    case 'past_due':
      return 'past_due';
    case 'unpaid':
      return 'past_due';
    case 'canceled':
      return 'canceled';
    case 'incomplete':
    case 'incomplete_expired':
    case 'paused':
      return 'past_due';
  }
}

export function resolvePlanIdFromPriceId(priceId: string): PlanId | null {
  return _resolvePlanIdFromPriceId(priceId);
}

export async function wasEventProcessed(eventId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: stripeEvents.id })
    .from(stripeEvents)
    .where(eq(stripeEvents.id, eventId))
    .limit(1);
  return Boolean(row);
}

export async function recordProcessedStripeEvent(
  eventId: string,
  type: string
): Promise<void> {
  try {
    await db
      .insert(stripeEvents)
      .values({ id: eventId, type })
      .onConflictDoNothing({ target: stripeEvents.id });
  } catch (error) {
    logger.warn('Failed to record stripe event', {
      eventId,
      type,
      error: error instanceof Error ? error.message : String(error)
    });
  }
}

export interface SubscriptionSyncResult {
  userId: string;
  previousPlanStatus: PlanStatus;
  nextPlanStatus: PlanStatus;
  previousCancelAtPeriodEnd: boolean;
  nextCancelAtPeriodEnd: boolean;
}

function _userIdFromStripeSubscriptionMetadata(
  subscription: Stripe.Subscription
): string | null {
  const meta = subscription.metadata;
  const raw = meta?.userId ?? meta?.user_id;
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

function _orgIdFromStripeSubscriptionMetadata(
  subscription: Stripe.Subscription
): string | null {
  const meta = subscription.metadata;
  const raw = meta?.organizationId ?? meta?.organization_id;
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

function _billingCurrencyFromStripe(
  currency: string | undefined
): 'usd' | 'brl' {
  return currency?.toLowerCase() === 'brl' ? 'brl' : 'usd';
}

async function _resolveTargetUserIdFromStripeSubscription(
  subscription: Stripe.Subscription,
  subByCustomer: Awaited<ReturnType<typeof getSubscriptionByStripeCustomerId>>
): Promise<string | null> {
  if (subByCustomer) {
    return subByCustomer.userId;
  }

  const fromMeta = _userIdFromStripeSubscriptionMetadata(subscription);
  if (fromMeta) {
    return fromMeta;
  }

  const orgFromMeta = _orgIdFromStripeSubscriptionMetadata(subscription);
  if (orgFromMeta) {
    return getOwnerUserIdForOrganization(orgFromMeta);
  }

  return null;
}

export async function syncSubscriptionToOrg(
  subscription: Stripe.Subscription
): Promise<SubscriptionSyncResult | null> {
  const customerId =
    typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer.id;

  const subByCustomer = await getSubscriptionByStripeCustomerId(customerId);

  const targetUserId = await _resolveTargetUserIdFromStripeSubscription(
    subscription,
    subByCustomer
  );

  if (!targetUserId) {
    logger.warn('Could not resolve user for Stripe subscription', {
      customerId,
      subscriptionId: subscription.id
    });
    return null;
  }

  const subRow = subByCustomer ?? (await getSubscriptionByUserId(targetUserId));

  const priceId = subscription.items.data[0]?.price?.id ?? null;
  const planId = priceId ? resolvePlanIdFromPriceId(priceId) : null;
  const nextStatus = mapStripeStatus(subscription.status);
  const nextCancelAtPeriodEnd = Boolean(subscription.cancel_at_period_end);

  const trialEndsAt =
    nextStatus === 'active'
      ? null
      : subscription.trial_end
        ? new Date(subscription.trial_end * 1000)
        : null;

  const periodStart = (subscription as { current_period_start?: number })
    .current_period_start;
  const periodEnd = (subscription as { current_period_end?: number })
    .current_period_end;

  const currentPeriodStart =
    typeof periodStart === 'number' ? new Date(periodStart * 1000) : null;
  const currentPeriodEnd =
    typeof periodEnd === 'number' ? new Date(periodEnd * 1000) : null;

  const stripeCurrency = (subscription as { currency?: string }).currency;
  const billingCurrency = _billingCurrencyFromStripe(stripeCurrency);

  const subPatch = {
    planStatus: nextStatus,
    stripeSubscriptionId: subscription.id,
    stripeCustomerId: customerId,
    trialEndsAt,
    currentPeriodStart,
    currentPeriodEnd,
    billingCurrency,
    cancelAtPeriodEnd: nextCancelAtPeriodEnd,
    cancelAt: subscription.cancel_at
      ? new Date(subscription.cancel_at * 1000)
      : null,
    updatedAt: new Date(),
    ...(planId ? { plan: planId } : {})
  };

  if (subRow) {
    await db
      .update(subscriptions)
      .set(subPatch)
      .where(eq(subscriptions.userId, targetUserId));
  } else {
    await db.insert(subscriptions).values({
      id: crypto.randomUUID(),
      userId: targetUserId,
      plan: planId ?? 'trial',
      planStatus: nextStatus,
      stripeCustomerId: customerId,
      stripeSubscriptionId: subscription.id,
      trialEndsAt,
      currentPeriodStart: currentPeriodStart ?? undefined,
      currentPeriodEnd: currentPeriodEnd ?? undefined,
      billingCurrency,
      cancelAtPeriodEnd: nextCancelAtPeriodEnd,
      cancelAt: subscription.cancel_at
        ? new Date(subscription.cancel_at * 1000)
        : null,
      updatedAt: new Date()
    });
  }

  const previousPlanStatus = (subRow?.planStatus ?? 'active') as PlanStatus;
  const previousCancelAtPeriodEnd = Boolean(subRow?.cancelAtPeriodEnd);

  return {
    userId: targetUserId,
    previousPlanStatus,
    nextPlanStatus: nextStatus,
    previousCancelAtPeriodEnd,
    nextCancelAtPeriodEnd: nextCancelAtPeriodEnd
  };
}

export async function applySubscriptionDeleted(
  subscription: Stripe.Subscription
): Promise<{ userId: string } | null> {
  const customerId =
    typeof subscription.customer === 'string'
      ? subscription.customer
      : subscription.customer.id;

  const subRow = await getSubscriptionByStripeCustomerId(customerId);
  const targetUserId = await _resolveTargetUserIdFromStripeSubscription(
    subscription,
    subRow
  );

  if (!targetUserId) {
    return null;
  }

  const existingSub = subRow ?? (await getSubscriptionByUserId(targetUserId));
  if (existingSub) {
    await db
      .update(subscriptions)
      .set({
        planStatus: 'canceled',
        stripeSubscriptionId: null,
        cancelAtPeriodEnd: false,
        cancelAt: null,
        updatedAt: new Date()
      })
      .where(eq(subscriptions.userId, targetUserId));
  }

  return { userId: targetUserId };
}

export async function findUserIdByStripeCustomer(
  customerId: string
): Promise<string | null> {
  const subRow = await getSubscriptionByStripeCustomerId(customerId);
  if (subRow) {
    return subRow.userId;
  }

  return null;
}

/** @deprecated Prefer findUserIdByStripeCustomer — kept for transitional imports */
export async function findOrgIdByCustomer(
  customerId: string
): Promise<string | null> {
  const userId = await findUserIdByStripeCustomer(customerId);
  if (!userId) return null;
  return resolveBillingOrgIdForUser(userId);
}

export async function applyInvoicePaymentFailed(
  invoice: Stripe.Invoice
): Promise<{ userId: string } | null> {
  const customerId =
    typeof invoice.customer === 'string'
      ? invoice.customer
      : invoice.customer?.id;

  if (!customerId) return null;

  const targetUserId = await findUserIdByStripeCustomer(customerId);
  if (!targetUserId) {
    return null;
  }

  const subRow = await getSubscriptionByStripeCustomerId(customerId);
  const existingSub = subRow ?? (await getSubscriptionByUserId(targetUserId));
  if (existingSub) {
    await db
      .update(subscriptions)
      .set({ planStatus: 'past_due', updatedAt: new Date() })
      .where(eq(subscriptions.userId, targetUserId));
  }

  return { userId: targetUserId };
}
