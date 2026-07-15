// LEGACY: superseded by apps/backend/src/modules/billing — deleted in T16
import { createLoggerClient } from '@repo/logger';
import { getStripeClient } from './client';
import { getOrCreateStripeCustomer } from './customer';

const logger = createLoggerClient('stripe.portal');

export interface CreateBillingPortalSessionParams {
  userId: string;
  returnUrl: string;
}

export async function createBillingPortalSession(
  params: CreateBillingPortalSessionParams
): Promise<{ url: string }> {
  const { customerId } = await getOrCreateStripeCustomer({
    userId: params.userId
  });

  const stripe = getStripeClient();
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: params.returnUrl
  });

  logger.info('Created billing portal session', {
    userId: params.userId,
    customerId
  });

  return { url: session.url };
}
