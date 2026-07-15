import type { PlanId } from '@repo/contracts/plans';
import { createLoggerClient } from '@repo/logger';
import { getSubscriptionService } from '../factory';
import { getStripePriceId } from '../plans/stripe-prices';
import { getStripeClient } from './client';

/**
 * Stripe subscription plan swap — copied from
 * `packages/plugins/stripe/subscription.ts`. The DB write flows through
 * `SubscriptionService.setPlan` (all Drizzle in the repository).
 */
const logger = createLoggerClient('stripe.subscription');

export interface UpdateSubscriptionPlanParams {
  orgId: string;
  planId: PlanId;
}

export async function updateSubscriptionPlan(
  params: UpdateSubscriptionPlanParams
): Promise<{ subscriptionId: string }> {
  const service = getSubscriptionService();
  const sub = await service.getSubscriptionByOrganizationId(params.orgId);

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

  await service.setPlan(sub.userId, params.planId);

  logger.info('Updated subscription plan', {
    orgId: params.orgId,
    planId: params.planId,
    subscriptionId: sub.stripeSubscriptionId
  });

  return { subscriptionId: sub.stripeSubscriptionId };
}
