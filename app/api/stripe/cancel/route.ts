import { NextResponse } from 'next/server';
import { dispatchBillingEmailsFromSync } from '@/packages/factory/billing/services/billing-email-dispatcher';
import { syncSubscriptionToOrg } from '@/packages/factory/billing/services/billing-state-service';
import { requireSession } from '@/packages/plugins/auth/auth-guard';
import { createLoggerClient } from '@/packages/plugins/logger/logger';
import {
  getStripeClient,
  getSubscriptionIdForUser
} from '@/packages/plugins/stripe';

const logger = createLoggerClient('stripe-cancel-route');

export async function POST() {
  const session = await requireSession('/admin');

  if (!session.ability.can('update', 'Settings')) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const subId = await getSubscriptionIdForUser(session.user.id);
  if (!subId) {
    return NextResponse.json({ error: 'no_subscription' }, { status: 400 });
  }

  try {
    const stripe = getStripeClient();
    const sub = await stripe.subscriptions.update(subId, {
      cancel_at_period_end: true
    });
    const syncResult = await syncSubscriptionToOrg(sub);
    if (syncResult) {
      await dispatchBillingEmailsFromSync(syncResult, { subscription: sub });
    }
    const accessUntil =
      sub.items?.data?.[0]?.current_period_end ?? sub.cancel_at ?? null;
    return NextResponse.json({ ok: true, accessUntil });
  } catch (error) {
    logger.error('Failed to cancel subscription', {
      userId: session.user.id,
      subscriptionId: subId,
      error: error instanceof Error ? error.message : String(error)
    });
    return NextResponse.json({ error: 'cancel_failed' }, { status: 500 });
  }
}
