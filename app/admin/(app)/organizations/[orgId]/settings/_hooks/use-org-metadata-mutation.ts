'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/packages/plugins/i18n';
import { toast } from '@/packages/ui/core-components/toaster';

interface UseOrgMetadataMutationOptions {
  successKey?: string;
  errorKey?: string;
}

async function putOrgMetadata({
  orgId,
  entries,
  fallbackError
}: {
  orgId: string;
  entries: Record<string, string | null>;
  fallbackError: string;
}) {
  const response = await fetch(`/api/organizations/${orgId}/metadata`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ entries })
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? fallbackError);
  }

  return response.json();
}

export function useOrgMetadataMutation(
  orgId: string,
  options: UseOrgMetadataMutationOptions = {}
) {
  const queryClient = useQueryClient();
  const { t } = useI18n();

  const successKey =
    options.successKey ?? 'admin_org_settings_general_toast_success';
  const errorKey = options.errorKey ?? 'admin_org_settings_general_toast_error';

  const {
    mutateAsync: updateMetadata,
    isPending: isPendingUpdateMetadata,
    error: updateMetadataError
  } = useMutation({
    mutationFn: (entries: Record<string, string | null>) =>
      putOrgMetadata({ orgId, entries, fallbackError: t(errorKey) }),
    onSuccess: () => {
      toast.success(t(successKey));
      queryClient.invalidateQueries({ queryKey: ['org-metadata', orgId] });
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  return {
    updateMetadata,
    isPendingUpdateMetadata,
    updateMetadataError
  };
}
