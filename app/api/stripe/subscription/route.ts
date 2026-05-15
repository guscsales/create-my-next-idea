import { type NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  PLAN_IDS,
  PURCHASABLE_PLAN_IDS,
  type PurchasablePlanId
} from '@/packages/factory/plans';
import { requireSession } from '@/packages/plugins/auth/auth-guard';
import { createLoggerClient } from '@/packages/plugins/logger/logger';
import { updateSubscriptionPlan } from '@/packages/plugins/stripe';

const logger = createLoggerClient('stripe-subscription-route');

const bodySchema = z.object({
  planId: z.enum(PLAN_IDS)
});

const PURCHASABLE_SET = new Set<string>(PURCHASABLE_PLAN_IDS);

export async function POST(request: NextRequest) {
  const session = await requireSession('/admin');
  if (!session?.organization) {
    return NextResponse.json(
      { error: 'no_active_organization' },
      { status: 400 }
    );
  }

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

  if (parsed.data.planId === session.organization.plan) {
    return NextResponse.json({ error: 'already_on_plan' }, { status: 400 });
  }

  const planId = parsed.data.planId as PurchasablePlanId;

  try {
    const result = await updateSubscriptionPlan({
      orgId: session.organization.id,
      planId
    });
    return NextResponse.json({ ok: true, planId, ...result });
  } catch (error) {
    logger.error('Failed to update subscription plan', {
      orgId: session.organization.id,
      planId,
      error: error instanceof Error ? error.message : String(error)
    });
    return NextResponse.json(
      { error: 'subscription_update_failed' },
      { status: 500 }
    );
  }
}
