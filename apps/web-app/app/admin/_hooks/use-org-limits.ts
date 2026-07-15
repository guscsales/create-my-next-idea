'use client';

import type { PlanId, PlanLimitKey } from '@repo/contracts/plans';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface OrgLimitsResponse {
  planId: PlanId;
  limits: Record<
    PlanLimitKey,
    { limit: number | null; used: number; remaining: number | null }
  >;
}

export function orgLimitsQueryOptions(orgId: string) {
  return {
    queryKey: ['org-limits', orgId] as const,
    queryFn: async (): Promise<OrgLimitsResponse> => {
      const { data, error } = await api.api
        .organizations({ id: orgId })
        .limits.get();
      if (error) throw new Error('Failed to load limits');
      return data as unknown as OrgLimitsResponse;
    },
    staleTime: 30_000
  };
}

export function useOrgLimits(orgId: string | undefined) {
  return useQuery<OrgLimitsResponse>({
    ...orgLimitsQueryOptions(orgId ?? ''),
    enabled: Boolean(orgId)
  });
}
