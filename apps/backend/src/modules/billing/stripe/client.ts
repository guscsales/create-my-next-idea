import Stripe from 'stripe';
import { env } from '../../../../env';

/**
 * Stripe SDK client singleton — copied from `packages/plugins/stripe/client.ts`.
 * The pinned `apiVersion` is LOAD-BEARING: it fixes the request/response shapes
 * the rest of the module relies on, so it must not drift.
 */
const STRIPE_API_VERSION = '2026-04-22.dahlia' as const;

let _client: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (_client) return _client;
  if (!env.PAYMENT_PROVIDER_SECRET_KEY) {
    throw new Error(
      'PAYMENT_PROVIDER_SECRET_KEY is not set — billing features are unavailable'
    );
  }
  _client = new Stripe(env.PAYMENT_PROVIDER_SECRET_KEY, {
    apiVersion: STRIPE_API_VERSION,
    typescript: true
  });
  return _client;
}

export function _resetStripeClientForTests(): void {
  _client = null;
}
