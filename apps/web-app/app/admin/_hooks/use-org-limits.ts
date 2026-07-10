'use client';

import type { PlanId, PlanLimitKey } from '@legacy/factory/plans';
import { useQuery } from '@tanstack/react-query';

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
      const r = await fetch(`/api/organizations/${orgId}/limits`);
      if (!r.ok) throw new Error('Failed to load limits');
      return r.json();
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
