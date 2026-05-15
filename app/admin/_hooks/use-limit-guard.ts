'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import type { PlanLimitKey } from '@/packages/factory/plans';
import { orgLimitsQueryOptions, useOrgLimits } from './use-org-limits';

export function useLimitGuard(
  orgId: string | undefined,
  key: PlanLimitKey
): {
  isBlocked: boolean;
  isLoading: boolean;
  check: () => Promise<boolean>;
} {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data, isLoading } = useOrgLimits(orgId);

  const entry = data?.limits[key];
  const isBlocked =
    !isLoading &&
    Boolean(entry) &&
    entry!.limit !== null &&
    entry!.remaining === 0;

  const check = useCallback(async () => {
    if (!orgId) return false;
    const fresh = await queryClient.fetchQuery(orgLimitsQueryOptions(orgId));
    const e = fresh.limits[key];
    if (e && e.limit !== null && e.remaining === 0) {
      router.push(`/admin/billing?limit=${encodeURIComponent(key)}#plans`);
      return true;
    }
    return false;
  }, [orgId, key, queryClient, router]);

  return { isBlocked, isLoading, check };
}
