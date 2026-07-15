import { describe, expect, it } from 'vitest';
import { getPlanById, getTrialEndDate, isPaidPlan } from '../utils';

describe('getPlanById', () => {
  it('returns the plan for a valid id', () => {
    expect(getPlanById('trial').id).toBe('trial');
    expect(getPlanById('starter').id).toBe('starter');
    expect(getPlanById('pro').id).toBe('pro');
    expect(getPlanById('enterprise').id).toBe('enterprise');
  });
});

describe('isPaidPlan', () => {
  it('treats every non-enterprise plan as paid', () => {
    expect(isPaidPlan('trial')).toBe(true);
    expect(isPaidPlan('starter')).toBe(true);
    expect(isPaidPlan('pro')).toBe(true);
    expect(isPaidPlan('enterprise')).toBe(false);
  });
});

describe('getTrialEndDate', () => {
  it('returns 14 days from the given date', () => {
    const start = new Date('2026-01-01T00:00:00Z');
    const expected = new Date(start);
    expected.setDate(expected.getDate() + 14);
    expect(getTrialEndDate(start).toISOString()).toBe(expected.toISOString());
  });

  it('defaults to now+14 when no date is provided', () => {
    const before = Date.now();
    const end = getTrialEndDate().getTime();
    const after = Date.now();
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    expect(end).toBeGreaterThanOrEqual(before + fourteenDaysMs - 1000);
    expect(end).toBeLessThanOrEqual(after + fourteenDaysMs + 1000);
  });
});
