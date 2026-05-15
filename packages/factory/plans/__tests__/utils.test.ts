import { addDays } from 'date-fns';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    STRIPE_PRICE_STARTER: 'price_test_solo',
    STRIPE_PRICE_PRO: 'price_test_scale'
  }
}));

const { getPlanById, getTrialEndDate, isPaidPlan } = await import('../utils');

describe('getPlanById', () => {
  it('returns the plan for a valid id', () => {
    expect(getPlanById('trial').id).toBe('trial');
    expect(getPlanById('starter').id).toBe('starter');
    expect(getPlanById('pro').id).toBe('pro');
    expect(getPlanById('enterprise').id).toBe('enterprise');
  });
});

describe('isPaidPlan', () => {
  it('treats every non-studio plan as paid', () => {
    expect(isPaidPlan('trial')).toBe(true);
    expect(isPaidPlan('starter')).toBe(true);
    expect(isPaidPlan('pro')).toBe(true);
    expect(isPaidPlan('enterprise')).toBe(false);
  });
});

describe('getTrialEndDate', () => {
  it('returns 14 days from the given date', () => {
    const start = new Date('2026-01-01T00:00:00Z');
    expect(getTrialEndDate(start).toISOString()).toBe(
      addDays(start, 14).toISOString()
    );
  });

  it('defaults to now+14 when no date provided', () => {
    const before = Date.now();
    const end = getTrialEndDate().getTime();
    const after = Date.now();
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    expect(end).toBeGreaterThanOrEqual(before + fourteenDaysMs - 1000);
    expect(end).toBeLessThanOrEqual(after + fourteenDaysMs + 1000);
  });
});
