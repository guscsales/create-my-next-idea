'use client';

import { toast } from '@repo/ui/core-components/toaster';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, edenErrorMessage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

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
  const { data, error } = await api.api
    .organizations({ id: orgId })
    .metadata.put({ entries });

  if (error) {
    throw new Error(edenErrorMessage(error, fallbackError));
  }

  return data;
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
