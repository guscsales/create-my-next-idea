import 'server-only';

import type { Currency } from '@repo/contracts/plans';
import { headers } from 'next/headers';
import { env } from '@/env';
import { getCurrencyFromCountry } from './geo-currency';

export async function getCurrencyFromRequest(): Promise<Currency> {
  if (env.MOCK_COUNTRY) {
    return getCurrencyFromCountry(env.MOCK_COUNTRY);
  }
  const h = await headers();
  return getCurrencyFromCountry(h.get('x-vercel-ip-country'));
}
