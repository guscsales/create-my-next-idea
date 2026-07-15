import { PLAN_IDS, type PlanId } from '@repo/contracts/plans';
import { env } from '../../../../env';

/**
 * Plan ⇄ Stripe Price id mapping — copied from
 * `packages/factory/plans/stripe-prices.ts`. One Stripe Price id per paid plan
 * (Stripe's multi-currency `currency_options` covers USD + BRL on the same id).
 */
const PLAN_TO_STRIPE_PRICE_ID: Record<PlanId, string | undefined> = {
  trial: undefined,
  starter: env.PAYMENT_PROVIDER_PRICE_STARTER,
  pro: env.PAYMENT_PROVIDER_PRICE_PRO,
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
