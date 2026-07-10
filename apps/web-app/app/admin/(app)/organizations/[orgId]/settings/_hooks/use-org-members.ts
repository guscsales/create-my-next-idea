'use client';

import { useQuery } from '@tanstack/react-query';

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
  const response = await fetch(`/api/organizations/${orgId}/users`);

  if (!response.ok) {
    throw new Error('Failed to fetch organization members');
  }

  return response.json();
}

export function useOrgMembers(orgId: string) {
  const { data: members, isLoading: isLoadingMembers } = useQuery({
    queryKey: ['org-members', orgId],
    queryFn: () => fetchOrgMembers(orgId)
  });

  return { members, isLoadingMembers };
}
