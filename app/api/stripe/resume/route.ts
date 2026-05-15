import { NextResponse } from 'next/server';
import { syncSubscriptionToOrg } from '@/packages/factory/billing/services/billing-state-service';
import { requireSession } from '@/packages/plugins/auth/auth-guard';
import { createLoggerClient } from '@/packages/plugins/logger/logger';
import {
  getStripeClient,
  getSubscriptionIdForUser
} from '@/packages/plugins/stripe';

const logger = createLoggerClient('stripe-resume-route');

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
      cancel_at_period_end: false
    });
    await syncSubscriptionToOrg(sub);
    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error('Failed to resume subscription', {
      userId: session.user.id,
      subscriptionId: subId,
      error: error instanceof Error ? error.message : String(error)
    });
    return NextResponse.json({ error: 'resume_failed' }, { status: 500 });
  }
}
