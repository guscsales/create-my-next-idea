// LEGACY: superseded by apps/backend/src/modules/billing — deleted in T16
import 'server-only';

import { getStripeClient } from '@legacy/plugins/stripe/client';
import type { Currency, PlanId } from '@repo/contracts/plans';
import { unstable_cache } from 'next/cache';
import { getStripePriceIdRecord } from './stripe-prices';

export interface FormattedPrice {
  amount: number;
  currency: Currency;
  formatted: string;
}

const fetchRawPrice = unstable_cache(
  async (priceId: string) => {
    const stripe = getStripeClient();
    return stripe.prices.retrieve(priceId, { expand: ['currency_options'] });
  },
  ['stripe-price'],
  { revalidate: 3600, tags: ['stripe-prices'] }
);

export async function fetchPlanPrice(
  planId: PlanId,
  currency: Currency
): Promise<FormattedPrice | null> {
  const priceId = getStripePriceIdRecord()[planId];
  if (!priceId) return null;

  const price = await fetchRawPrice(priceId);
  const opts = price.currency_options?.[currency];
  const unitAmount =
    opts?.unit_amount ??
    (price.currency === currency ? price.unit_amount : null);

  if (unitAmount == null) return null;

  return {
    amount: unitAmount,
    currency,
    formatted: formatStripeAmount(unitAmount, currency)
  };
}

function formatStripeAmount(cents: number, currency: Currency): string {
  const amount = cents / 100;
  if (currency === 'brl') return `R$${amount.toFixed(0)}`;
  return `$${amount.toFixed(0)}`;
}
