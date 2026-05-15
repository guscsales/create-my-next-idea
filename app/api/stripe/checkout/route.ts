import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { env } from '@/env';
import {
  PLAN_IDS,
  PURCHASABLE_PLAN_IDS,
  type PurchasablePlanId
} from '@/packages/factory/plans';
import { requireSession } from '@/packages/plugins/auth/auth-guard';
import { createLoggerClient } from '@/packages/plugins/logger/logger';
import { createHostedCheckoutSession } from '@/packages/plugins/stripe';

const logger = createLoggerClient('stripe-checkout-route');

const bodySchema = z.object({
  planId: z.enum(PLAN_IDS)
});

const PURCHASABLE_SET = new Set<string>(PURCHASABLE_PLAN_IDS);

export async function POST(request: NextRequest) {
  const session = await requireSession('/admin');

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }

  if (!PURCHASABLE_SET.has(parsed.data.planId)) {
    return NextResponse.json(
      { error: 'plan_not_purchasable' },
      { status: 400 }
    );
  }

  const planId = parsed.data.planId as PurchasablePlanId;
  const billingPath = '/admin/billing';
  const successUrl = `${env.NEXT_PUBLIC_WEBSITE_URL}${billingPath}?session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${env.NEXT_PUBLIC_WEBSITE_URL}${billingPath}`;

  try {
    const result = await createHostedCheckoutSession({
      userId: session.user.id,
      planId,
      successUrl,
      cancelUrl
    });
    return NextResponse.json(result);
  } catch (error) {
    logger.error('Failed to create checkout session', {
      userId: session.user.id,
      planId,
      error: error instanceof Error ? error.message : String(error)
    });
    return NextResponse.json({ error: 'checkout_failed' }, { status: 500 });
  }
}
