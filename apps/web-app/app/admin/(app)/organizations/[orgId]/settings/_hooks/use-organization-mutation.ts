'use client';

import { toast } from '@repo/ui/core-components/toaster';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, edenErrorMessage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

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
  const { data: updated, error } = await api.api
    .organizations({ id: orgId })
    .put(data);

  if (error) {
    throw new Error(edenErrorMessage(error, fallbackError));
  }

  return updated;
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
