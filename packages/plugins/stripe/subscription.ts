// LEGACY: superseded by apps/backend/src/modules/billing — deleted in T16
import type { PlanId } from '@legacy/factory/plans';
import { getStripePriceId } from '@legacy/factory/plans/stripe-prices';
import { getSubscriptionByOrganizationId } from '@legacy/factory/subscriptions/services/subscription-service';
import { db } from '@repo/db';
import { subscriptions } from '@repo/db/schemas';
import { createLoggerClient } from '@repo/logger';
import { eq } from 'drizzle-orm';
import { getStripeClient } from './client';

const logger = createLoggerClient('stripe.subscription');

export interface UpdateSubscriptionPlanParams {
  orgId: string;
  planId: PlanId;
}

export async function updateSubscriptionPlan(
  params: UpdateSubscriptionPlanParams
): Promise<{ subscriptionId: string }> {
  const sub = await getSubscriptionByOrganizationId(params.orgId);

  if (!sub?.stripeSubscriptionId) {
    throw new Error(`Organization ${params.orgId} has no active subscription`);
  }

  const stripe = getStripeClient();
  const stripeSubscription = await stripe.subscriptions.retrieve(
    sub.stripeSubscriptionId
  );
  const item = stripeSubscription.items.data[0];
  if (!item) {
    throw new Error(`Subscription ${sub.stripeSubscriptionId} has no items`);
  }

  const newPriceId = getStripePriceId(params.planId);

  await stripe.subscriptions.update(sub.stripeSubscriptionId, {
    items: [{ id: item.id, price: newPriceId }],
    proration_behavior: 'none'
  });

  const now = new Date();

  await db
    .update(subscriptions)
    .set({ plan: params.planId, updatedAt: now })
    .where(eq(subscriptions.userId, sub.userId));

  logger.info('Updated subscription plan', {
    orgId: params.orgId,
    planId: params.planId,
    subscriptionId: sub.stripeSubscriptionId
  });

  return { subscriptionId: sub.stripeSubscriptionId };
}
