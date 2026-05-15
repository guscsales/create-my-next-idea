import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    STRIPE_SECRET_KEY: 'sk_test_123',
    STRIPE_PRICE_STARTER: 'price_test_solo',
    STRIPE_PRICE_PRO: 'price_test_scale'
  }
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({
  unstable_cache: <T extends (...args: unknown[]) => unknown>(fn: T) => fn
}));

const pricesRetrieve = vi.fn();

vi.mock('@/packages/plugins/stripe/client', () => ({
  getStripeClient: () => ({
    prices: {
      retrieve: (...args: unknown[]) => pricesRetrieve(...args)
    }
  })
}));

const { fetchPlanPrice } = await import('../stripe-price-fetcher');

beforeEach(() => {
  pricesRetrieve.mockReset();
});

describe('fetchPlanPrice', () => {
  it('returns null for studio (no Stripe price configured)', async () => {
    const result = await fetchPlanPrice('enterprise', 'usd');
    expect(result).toBeNull();
    expect(pricesRetrieve).not.toHaveBeenCalled();
  });

  it('returns null for trial (no Stripe price configured)', async () => {
    const result = await fetchPlanPrice('trial', 'usd');
    expect(result).toBeNull();
    expect(pricesRetrieve).not.toHaveBeenCalled();
  });

  it('uses unit_amount when currency matches the Price default currency', async () => {
    pricesRetrieve.mockResolvedValue({
      currency: 'usd',
      unit_amount: 4900,
      currency_options: { brl: { unit_amount: 19900 } }
    });
    const result = await fetchPlanPrice('starter', 'usd');
    expect(result).toEqual({
      amount: 4900,
      currency: 'usd',
      formatted: '$49'
    });
    expect(pricesRetrieve).toHaveBeenCalledWith('price_test_solo', {
      expand: ['currency_options']
    });
  });

  it('uses currency_options when an alt currency is requested', async () => {
    pricesRetrieve.mockResolvedValue({
      currency: 'usd',
      unit_amount: 4900,
      currency_options: { brl: { unit_amount: 19900 } }
    });
    const result = await fetchPlanPrice('starter', 'brl');
    expect(result).toEqual({
      amount: 19900,
      currency: 'brl',
      formatted: 'R$199'
    });
  });

  it('returns null when no amount is available for the requested currency', async () => {
    pricesRetrieve.mockResolvedValue({
      currency: 'usd',
      unit_amount: 4900,
      currency_options: {}
    });
    const result = await fetchPlanPrice('starter', 'brl');
    expect(result).toBeNull();
  });
});
