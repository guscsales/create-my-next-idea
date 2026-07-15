import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    PAYMENT_PROVIDER_SECRET_KEY: 'sk_test_123',
    PAYMENT_PROVIDER_PRICE_STARTER: 'price_test_solo',
    PAYMENT_PROVIDER_PRICE_PRO: 'price_test_scale'
  }
}));

const pricesRetrieve = vi.fn();

vi.mock('../../stripe/client', () => ({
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
  it('returns null for enterprise (no Stripe price configured)', async () => {
    expect(await fetchPlanPrice('enterprise', 'usd')).toBeNull();
    expect(pricesRetrieve).not.toHaveBeenCalled();
  });

  it('returns null for trial (no Stripe price configured)', async () => {
    expect(await fetchPlanPrice('trial', 'usd')).toBeNull();
    expect(pricesRetrieve).not.toHaveBeenCalled();
  });

  it('uses unit_amount when the currency matches the Price default currency', async () => {
    pricesRetrieve.mockResolvedValue({
      currency: 'usd',
      unit_amount: 4900,
      currency_options: { brl: { unit_amount: 19900 } }
    });
    expect(await fetchPlanPrice('starter', 'usd')).toEqual({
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
    expect(await fetchPlanPrice('starter', 'brl')).toEqual({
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
    expect(await fetchPlanPrice('starter', 'brl')).toBeNull();
  });
});
