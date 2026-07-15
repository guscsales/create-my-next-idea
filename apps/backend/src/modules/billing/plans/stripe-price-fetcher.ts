import type { Currency, PlanId } from '@repo/contracts/plans';
import { getStripeClient } from '../stripe/client';
import { getStripePriceIdRecord } from './stripe-prices';

/**
 * Live Stripe price fetch — copied from
 * `packages/factory/plans/stripe-price-fetcher.ts`.
 *
 * DEVIATION: the legacy module wraps the fetch in Next's `unstable_cache`
 * (`next/cache`) and imports `server-only`. Neither exists in the Bun/Elysia
 * backend, so this port drops the Next cache layer — the fetch runs against
 * Stripe directly. Behaviour (currency resolution + formatting) is identical; a
 * caching layer can be re-added with a runtime-appropriate mechanism if a hot
 * path ever needs it. No backend route consumes this today (pricing UI stays in
 * the web-app until T15/T16); it is ported for parity + future reuse.
 */
export interface FormattedPrice {
  amount: number;
  currency: Currency;
  formatted: string;
}

async function _fetchRawPrice(priceId: string) {
  const stripe = getStripeClient();
  return stripe.prices.retrieve(priceId, { expand: ['currency_options'] });
}

export async function fetchPlanPrice(
  planId: PlanId,
  currency: Currency
): Promise<FormattedPrice | null> {
  const priceId = getStripePriceIdRecord()[planId];
  if (!priceId) return null;

  const price = await _fetchRawPrice(priceId);
  const opts = price.currency_options?.[currency];
  const unitAmount =
    opts?.unit_amount ??
    (price.currency === currency ? price.unit_amount : null);

  if (unitAmount == null) return null;

  return {
    amount: unitAmount,
    currency,
    formatted: _formatStripeAmount(unitAmount, currency)
  };
}

function _formatStripeAmount(cents: number, currency: Currency): string {
  const amount = cents / 100;
  if (currency === 'brl') return `R$${amount.toFixed(0)}`;
  return `$${amount.toFixed(0)}`;
}
