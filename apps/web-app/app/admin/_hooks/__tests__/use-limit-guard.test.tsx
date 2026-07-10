// @vitest-environment jsdom

import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush })
}));

const mockUseOrgLimits = vi.fn();
const mockFetchQuery = vi.fn();
vi.mock('../use-org-limits', () => ({
  useOrgLimits: (...args: unknown[]) => mockUseOrgLimits(...args),
  orgLimitsQueryOptions: (orgId: string) => ({
    queryKey: ['org-limits', orgId],
    queryFn: () => Promise.resolve(undefined),
    staleTime: 30_000
  })
}));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({
    fetchQuery: (...args: unknown[]) => mockFetchQuery(...args)
  })
}));

import { useLimitGuard } from '../use-limit-guard';

beforeEach(() => {
  mockPush.mockReset();
  mockUseOrgLimits.mockReset();
  mockFetchQuery.mockReset();
});

describe('useLimitGuard', () => {
  it('isBlocked=false while loading', () => {
    mockUseOrgLimits.mockReturnValue({ data: undefined, isLoading: true });
    const { result } = renderHook(() => useLimitGuard('org_1', 'seats'));
    expect(result.current.isBlocked).toBe(false);
  });

  it('isBlocked=false when remaining > 0', () => {
    mockUseOrgLimits.mockReturnValue({
      data: {
        planId: 'starter',
        limits: { seats: { limit: 1, used: 0, remaining: 1 } }
      },
      isLoading: false
    });
    const { result } = renderHook(() => useLimitGuard('org_1', 'seats'));
    expect(result.current.isBlocked).toBe(false);
  });

  it('isBlocked=false when limit is null (Studio)', () => {
    mockUseOrgLimits.mockReturnValue({
      data: {
        planId: 'enterprise',
        limits: { seats: { limit: null, used: 99, remaining: null } }
      },
      isLoading: false
    });
    const { result } = renderHook(() => useLimitGuard('org_1', 'seats'));
    expect(result.current.isBlocked).toBe(false);
  });

  it('isBlocked=true when remaining=0', () => {
    mockUseOrgLimits.mockReturnValue({
      data: {
        planId: 'starter',
        limits: { seats: { limit: 1, used: 1, remaining: 0 } }
      },
      isLoading: false
    });
    const { result } = renderHook(() => useLimitGuard('org_1', 'seats'));
    expect(result.current.isBlocked).toBe(true);
  });

  it('check() returns false when remaining > 0 and does not redirect', async () => {
    mockUseOrgLimits.mockReturnValue({ data: undefined, isLoading: false });
    mockFetchQuery.mockResolvedValue({
      planId: 'starter',
      limits: { seats: { limit: 1, used: 0, remaining: 1 } }
    });
    const { result } = renderHook(() => useLimitGuard('org_1', 'seats'));
    expect(await result.current.check()).toBe(false);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('check() awaits fresh data and redirects when blocked', async () => {
    mockUseOrgLimits.mockReturnValue({ data: undefined, isLoading: true });
    mockFetchQuery.mockResolvedValue({
      planId: 'starter',
      limits: { seats: { limit: 1, used: 1, remaining: 0 } }
    });
    const { result } = renderHook(() => useLimitGuard('org_1', 'seats'));
    expect(await result.current.check()).toBe(true);
    expect(mockPush).toHaveBeenCalledWith('/admin/billing?limit=seats#plans');
  });

  it('check() returns false when orgId is undefined', async () => {
    mockUseOrgLimits.mockReturnValue({ data: undefined, isLoading: false });
    const { result } = renderHook(() => useLimitGuard(undefined, 'seats'));
    expect(await result.current.check()).toBe(false);
    expect(mockFetchQuery).not.toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('redirect URL encodes the limit key', async () => {
    mockUseOrgLimits.mockReturnValue({ data: undefined, isLoading: false });
    mockFetchQuery.mockResolvedValue({
      planId: 'starter',
      limits: { contents_per_month: { limit: 20, used: 20, remaining: 0 } }
    });
    const { result } = renderHook(() =>
      useLimitGuard('org_1', 'contents_per_month')
    );
    await result.current.check();
    expect(mockPush).toHaveBeenCalledWith(
      '/admin/billing?limit=contents_per_month#plans'
    );
  });
});
