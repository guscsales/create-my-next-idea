import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    PAYMENT_PROVIDER_SECRET_KEY: 'sk_test_123',
    PAYMENT_PROVIDER_WEBHOOK_SECRET: 'whsec_test'
  }
}));

// The Bun runtime forces the async WebCrypto HMAC path, so the port uses
// `constructEventAsync` (async `verifyAndParse`). The mock mirrors that.
const constructEventAsync = vi.fn();

vi.mock('../client', () => ({
  getStripeClient: () => ({
    webhooks: {
      constructEventAsync: (...args: unknown[]) => constructEventAsync(...args)
    }
  })
}));

beforeEach(() => {
  constructEventAsync.mockReset();
});

describe('verifyAndParse', () => {
  it('throws StripeSignatureVerificationError when the signature header is missing', async () => {
    const { verifyAndParse, StripeSignatureVerificationError } = await import(
      '../webhook'
    );
    await expect(
      verifyAndParse({ rawBody: '{}', signature: null })
    ).rejects.toBeInstanceOf(StripeSignatureVerificationError);
  });

  it('passes raw body, signature, and webhook secret to constructEventAsync', async () => {
    constructEventAsync.mockResolvedValue({ id: 'evt_1', type: 'ping' });
    const { verifyAndParse } = await import('../webhook');
    const event = await verifyAndParse({
      rawBody: '{"hello":"world"}',
      signature: 't=1,v1=abc'
    });
    expect(event).toEqual({ id: 'evt_1', type: 'ping' });
    expect(constructEventAsync).toHaveBeenCalledWith(
      '{"hello":"world"}',
      't=1,v1=abc',
      'whsec_test'
    );
  });

  it('wraps Stripe signature errors in StripeSignatureVerificationError', async () => {
    constructEventAsync.mockRejectedValue(new Error('Invalid signature'));
    const { verifyAndParse, StripeSignatureVerificationError } = await import(
      '../webhook'
    );
    await expect(
      verifyAndParse({ rawBody: '{}', signature: 'bad' })
    ).rejects.toBeInstanceOf(StripeSignatureVerificationError);
  });
});
