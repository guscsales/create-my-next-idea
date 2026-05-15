import type { Currency } from './plans-config';

export function getCurrencyFromCountry(country: string | null): Currency {
  if (!country) return 'usd';
  return country.toUpperCase() === 'BR' ? 'brl' : 'usd';
}
