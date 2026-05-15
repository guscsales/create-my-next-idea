'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/packages/plugins/i18n';
import { toast } from '@/packages/ui/core-components/toaster';

interface UpdateOrganizationData {
  name: string;
  logo?: string;
  businessDescription?: string;
  businessOffers?: { name: string; description: string }[];
}

async function putOrganization({
  orgId,
  data,
  fallbackError
}: {
  orgId: string;
  data: UpdateOrganizationData;
  fallbackError: string;
}) {
  const response = await fetch(`/api/organizations/${orgId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? fallbackError);
  }

  return response.json();
}

export function useOrganizationMutation(orgId: string) {
  const queryClient = useQueryClient();
  const { t } = useI18n();

  const {
    mutateAsync: updateOrganization,
    isPending: isPendingUpdateOrganization,
    error: updateOrganizationError
  } = useMutation({
    mutationFn: (data: UpdateOrganizationData) =>
      putOrganization({
        orgId,
        data,
        fallbackError: t('admin_org_settings_general_toast_error')
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization', orgId] });
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  return {
    updateOrganization,
    isPendingUpdateOrganization,
    updateOrganizationError
  };
}
