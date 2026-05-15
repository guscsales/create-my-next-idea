import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    STRIPE_SECRET_KEY: 'sk_test_123',
    STRIPE_WEBHOOK_SECRET: 'whsec_test'
  }
}));

const constructEvent = vi.fn();

vi.mock('../client', () => ({
  getStripeClient: () => ({
    webhooks: {
      constructEvent: (...args: unknown[]) => constructEvent(...args)
    }
  })
}));

beforeEach(() => {
  constructEvent.mockReset();
});

describe('verifyAndParse', () => {
  it('throws StripeSignatureVerificationError when signature header missing', async () => {
    const { verifyAndParse, StripeSignatureVerificationError } = await import(
      '../webhook'
    );
    expect(() => verifyAndParse({ rawBody: '{}', signature: null })).toThrow(
      StripeSignatureVerificationError
    );
  });

  it('passes raw body, signature, and webhook secret to constructEvent', async () => {
    constructEvent.mockReturnValue({ id: 'evt_1', type: 'ping' });
    const { verifyAndParse } = await import('../webhook');
    const event = verifyAndParse({
      rawBody: '{"hello":"world"}',
      signature: 't=1,v1=abc'
    });
    expect(event).toEqual({ id: 'evt_1', type: 'ping' });
    expect(constructEvent).toHaveBeenCalledWith(
      '{"hello":"world"}',
      't=1,v1=abc',
      'whsec_test'
    );
  });

  it('wraps Stripe signature errors in StripeSignatureVerificationError', async () => {
    constructEvent.mockImplementation(() => {
      throw new Error('Invalid signature');
    });
    const { verifyAndParse, StripeSignatureVerificationError } = await import(
      '../webhook'
    );
    expect(() => verifyAndParse({ rawBody: '{}', signature: 'bad' })).toThrow(
      StripeSignatureVerificationError
    );
  });
});
