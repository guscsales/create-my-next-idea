import type Stripe from 'stripe';
import type { SubscriptionSyncResult } from '@/packages/factory/billing/services/billing-state-service';
import type { stripeSendBillingEmail } from '@/packages/trigger/stripe-send-billing-email';
import { triggerTask } from '@/packages/trigger/utils';

interface DispatchOptions {
  eventId?: string;
  subscription?: Stripe.Subscription;
}

export async function dispatchBillingEmailsFromSync(
  result: SubscriptionSyncResult,
  options: DispatchOptions = {}
): Promise<void> {
  const { eventId, subscription } = options;
  const baseContext = {
    userId: result.userId,
    ...(eventId ? { eventId } : {})
  };

  if (
    result.previousPlanStatus !== 'active' &&
    result.nextPlanStatus === 'active'
  ) {
    await triggerTask<typeof stripeSendBillingEmail>(
      'stripe-send-billing-email',
      { userId: result.userId, kind: 'active' },
      { context: { ...baseContext, kind: 'active' } }
    );
  } else if (result.nextPlanStatus === 'past_due') {
    await triggerTask<typeof stripeSendBillingEmail>(
      'stripe-send-billing-email',
      { userId: result.userId, kind: 'past_due' },
      { context: { ...baseContext, kind: 'past_due' } }
    );
  }

  if (!result.previousCancelAtPeriodEnd && result.nextCancelAtPeriodEnd) {
    const cancelAt = subscription?.cancel_at
      ? new Date(subscription.cancel_at * 1000).toISOString()
      : undefined;
    await triggerTask<typeof stripeSendBillingEmail>(
      'stripe-send-billing-email',
      { userId: result.userId, kind: 'cancel_scheduled', cancelAt },
      { context: { ...baseContext, kind: 'cancel_scheduled' } }
    );
  }
}
