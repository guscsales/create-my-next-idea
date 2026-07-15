import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    PAYMENT_PROVIDER_SECRET_KEY: 'sk_test_123'
  }
}));

const stripeCtor = vi.fn();

vi.mock('stripe', () => ({
  default: class MockStripe {
    constructor(secret: string, options: object) {
      stripeCtor(secret, options);
    }
  }
}));

beforeEach(async () => {
  stripeCtor.mockClear();
  const mod = await import('../client');
  mod._resetStripeClientForTests();
});

describe('getStripeClient', () => {
  it('constructs the Stripe SDK with the configured secret + apiVersion', async () => {
    const { getStripeClient } = await import('../client');
    getStripeClient();
    expect(stripeCtor).toHaveBeenCalledTimes(1);
    expect(stripeCtor).toHaveBeenCalledWith(
      'sk_test_123',
      expect.objectContaining({
        apiVersion: '2026-04-22.dahlia',
        typescript: true
      })
    );
  });

  it('returns the same singleton across calls', async () => {
    const { getStripeClient } = await import('../client');
    const a = getStripeClient();
    const b = getStripeClient();
    expect(stripeCtor).toHaveBeenCalledTimes(1);
    expect(a).toBe(b);
  });

  it('reset helper rebuilds a fresh instance', async () => {
    const { getStripeClient, _resetStripeClientForTests } = await import(
      '../client'
    );
    getStripeClient();
    _resetStripeClientForTests();
    getStripeClient();
    expect(stripeCtor).toHaveBeenCalledTimes(2);
  });
});
