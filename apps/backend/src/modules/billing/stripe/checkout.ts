import type { PlanId } from '@repo/contracts/plans';
import { createLoggerClient } from '@repo/logger';
import { getStripePriceId } from '../plans/stripe-prices';
import { isPaidPlan } from '../plans/utils';
import { getStripeClient } from './client';
import { getOrCreateStripeCustomer } from './customer';

/**
 * Hosted Stripe Checkout session creation — copied from
 * `packages/plugins/stripe/checkout.ts`.
 */
const logger = createLoggerClient('stripe.checkout');

export interface CreateHostedCheckoutSessionParams {
  userId: string;
  planId: PlanId;
  successUrl: string;
  cancelUrl: string;
}

export async function createHostedCheckoutSession(
  params: CreateHostedCheckoutSessionParams
): Promise<{ url: string; sessionId: string }> {
  if (!isPaidPlan(params.planId)) {
    throw new Error(`Plan ${params.planId} is not available for checkout`);
  }

  const priceId = getStripePriceId(params.planId);
  const { customerId } = await getOrCreateStripeCustomer({
    userId: params.userId
  });

  const stripe = getStripeClient();

  const session = await stripe.checkout.sessions.create({
    ui_mode: 'hosted_page',
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    adaptive_pricing: { enabled: true },
    subscription_data: {
      metadata: {
        userId: params.userId,
        planId: params.planId
      }
    },
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    metadata: {
      userId: params.userId,
      planId: params.planId
    }
  });

  if (!session.url) {
    throw new Error('Stripe did not return a url for hosted checkout');
  }

  logger.info('Created hosted checkout session', {
    userId: params.userId,
    planId: params.planId,
    sessionId: session.id
  });

  return { url: session.url, sessionId: session.id };
}
