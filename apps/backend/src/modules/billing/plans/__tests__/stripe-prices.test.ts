import { describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    PAYMENT_PROVIDER_PRICE_STARTER: 'price_test_solo',
    PAYMENT_PROVIDER_PRICE_PRO: 'price_test_scale'
  }
}));

const { getStripePriceId, resolvePlanIdFromPriceId } = await import(
  '../stripe-prices'
);

describe('getStripePriceId', () => {
  it('returns the env-resolved price id per paid plan', () => {
    expect(getStripePriceId('starter')).toBe('price_test_solo');
    expect(getStripePriceId('pro')).toBe('price_test_scale');
  });

  it('throws for the enterprise plan (no Stripe price)', () => {
    expect(() => getStripePriceId('enterprise')).toThrow(/no Stripe price/i);
  });

  it('throws for the trial plan (no Stripe price)', () => {
    expect(() => getStripePriceId('trial')).toThrow(/no Stripe price/i);
  });
});

describe('resolvePlanIdFromPriceId', () => {
  it('resolves the plan id for known Stripe prices', () => {
    expect(resolvePlanIdFromPriceId('price_test_solo')).toBe('starter');
    expect(resolvePlanIdFromPriceId('price_test_scale')).toBe('pro');
  });

  it('returns null for unknown price ids', () => {
    expect(resolvePlanIdFromPriceId('price_unknown')).toBeNull();
  });
});
