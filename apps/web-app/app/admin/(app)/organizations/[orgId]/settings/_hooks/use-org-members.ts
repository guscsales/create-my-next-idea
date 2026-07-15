'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

interface OrgMember {
  memberId: string;
  role: string;
  userId: string;
  userName: string;
  userEmail: string;
  userImage: string | null;
  createdAt: string;
}

async function fetchOrgMembers(orgId: string): Promise<OrgMember[]> {
  const { data, error } = await api.api
    .organizations({ id: orgId })
    .users.get();

  if (error) {
    throw new Error('Failed to fetch organization members');
  }

  return data as unknown as OrgMember[];
}

export function useOrgMembers(orgId: string) {
  const { data: members, isLoading: isLoadingMembers } = useQuery({
    queryKey: ['org-members', orgId],
    queryFn: () => fetchOrgMembers(orgId)
  });

  return { members, isLoadingMembers };
}
