import 'server-only';

import { type Currency, getCurrencyFromCountry } from '@repo/contracts/plans';
import { headers } from 'next/headers';
import { env } from '@/env';

/**
 * Resolves the billing display currency from the request geo header. This is a
 * web-app (request-scoped) concern — the backend, sitting behind the web-app's
 * server-to-server call, never sees the caller's `x-vercel-ip-country` header,
 * so the currency is computed here and passed to the backend billing endpoints.
 * Ported from the legacy `factory/plans/geo-currency-server.ts`.
 */
export async function getCurrencyFromRequest(): Promise<Currency> {
  if (env.MOCK_COUNTRY) {
    return getCurrencyFromCountry(env.MOCK_COUNTRY);
  }
  const h = await headers();
  return getCurrencyFromCountry(h.get('x-vercel-ip-country'));
}
