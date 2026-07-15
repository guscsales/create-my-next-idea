// LEGACY: superseded by apps/backend/src/modules/billing — deleted in T16
import { PLAN_IDS, type PlanId } from '@repo/contracts/plans';
import { env } from '@/env';

const PLAN_TO_STRIPE_PRICE_ID: Record<PlanId, string | undefined> = {
  trial: undefined,
  starter: env.STRIPE_PRICE_STARTER,
  pro: env.STRIPE_PRICE_PRO,
  enterprise: undefined
};

export function getStripePriceIdRecord(): Record<PlanId, string | undefined> {
  return PLAN_TO_STRIPE_PRICE_ID;
}

export function getStripePriceId(planId: PlanId): string {
  const priceId = PLAN_TO_STRIPE_PRICE_ID[planId];
  if (!priceId) {
    throw new Error(`Plan ${planId} has no Stripe price`);
  }
  return priceId;
}

export function resolvePlanIdFromPriceId(priceId: string): PlanId | null {
  for (const id of PLAN_IDS) {
    if (PLAN_TO_STRIPE_PRICE_ID[id] === priceId) {
      return id;
    }
  }
  return null;
}
