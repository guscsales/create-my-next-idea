import type { Currency } from '@repo/contracts/plans';

/**
 * Country → billing currency mapping — copied from
 * `packages/factory/plans/geo-currency.ts`. The Next-only server variant
 * (`geo-currency-server.ts`, which reads `next/headers`) has no backend consumer
 * and is intentionally NOT ported.
 */
export function getCurrencyFromCountry(country: string | null): Currency {
  if (!country) return 'usd';
  return country.toUpperCase() === 'BR' ? 'brl' : 'usd';
}
