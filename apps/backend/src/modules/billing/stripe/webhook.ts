import { createLoggerClient } from '@repo/logger';
import type Stripe from 'stripe';
import { env } from '../../../../env';
import { getStripeClient } from './client';

/**
 * Stripe webhook signature verification — copied from
 * `packages/plugins/stripe/webhook.ts`.
 *
 * RUNTIME NOTE (deviation from legacy): the backend runs on Bun, where the
 * Stripe SDK selects the WebCrypto (`SubtleCryptoProvider`) HMAC backend, which
 * ONLY supports async verification. The synchronous `constructEvent` used by the
 * Next.js legacy route throws `CryptoProviderOnlySupportsAsyncError` under Bun,
 * so this port uses `constructEventAsync` and `verifyAndParse` is async. The
 * async path also works under Node (the vitest runtime), so tests exercise the
 * exact code path production uses.
 */
const logger = createLoggerClient('stripe.webhook');

export class StripeSignatureVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StripeSignatureVerificationError';
  }
}

export interface VerifyAndParseParams {
  rawBody: string;
  signature: string | null;
}

export async function verifyAndParse(
  params: VerifyAndParseParams
): Promise<Stripe.Event> {
  if (!params.signature) {
    throw new StripeSignatureVerificationError(
      'Missing Stripe-Signature header'
    );
  }

  if (!env.PAYMENT_PROVIDER_WEBHOOK_SECRET) {
    throw new StripeSignatureVerificationError(
      'PAYMENT_PROVIDER_WEBHOOK_SECRET is not set'
    );
  }

  const stripe = getStripeClient();
  try {
    return await stripe.webhooks.constructEventAsync(
      params.rawBody,
      params.signature,
      env.PAYMENT_PROVIDER_WEBHOOK_SECRET
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown error';
    logger.warn('Stripe webhook signature verification failed', { message });
    throw new StripeSignatureVerificationError(message);
  }
}
