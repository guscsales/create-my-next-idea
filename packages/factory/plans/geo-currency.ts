// LEGACY: superseded by apps/backend/src/modules/billing — deleted in T16
import type { Currency } from '@repo/contracts/plans';

export function getCurrencyFromCountry(country: string | null): Currency {
  if (!country) return 'usd';
  return country.toUpperCase() === 'BR' ? 'brl' : 'usd';
}
