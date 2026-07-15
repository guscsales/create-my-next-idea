import { describe, expect, it } from 'vitest';
import { getCurrencyFromCountry } from '../geo-currency';

describe('getCurrencyFromCountry', () => {
  it('returns brl for BR', () => {
    expect(getCurrencyFromCountry('BR')).toBe('brl');
  });

  it('is case-insensitive', () => {
    expect(getCurrencyFromCountry('br')).toBe('brl');
    expect(getCurrencyFromCountry('Br')).toBe('brl');
  });

  it('returns usd for US, FR, DE, JP, etc.', () => {
    expect(getCurrencyFromCountry('US')).toBe('usd');
    expect(getCurrencyFromCountry('FR')).toBe('usd');
    expect(getCurrencyFromCountry('DE')).toBe('usd');
    expect(getCurrencyFromCountry('JP')).toBe('usd');
  });

  it('returns usd for null / empty', () => {
    expect(getCurrencyFromCountry(null)).toBe('usd');
    expect(getCurrencyFromCountry('')).toBe('usd');
  });
});
