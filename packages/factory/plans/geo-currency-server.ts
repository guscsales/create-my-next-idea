import 'server-only';

import { headers } from 'next/headers';
import { env } from '@/env';
import { getCurrencyFromCountry } from './geo-currency';
import type { Currency } from './plans-config';

export async function getCurrencyFromRequest(): Promise<Currency> {
  if (env.MOCK_COUNTRY) {
    return getCurrencyFromCountry(env.MOCK_COUNTRY);
  }
  const h = await headers();
  return getCurrencyFromCountry(h.get('x-vercel-ip-country'));
}
