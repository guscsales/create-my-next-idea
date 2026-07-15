'use client';

import { toast } from '@repo/ui/core-components/toaster';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, edenErrorMessage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

async function postRegenerateKey(
  orgId: string,
  fallbackError: string
): Promise<{ apiKey: string }> {
  const { data, error } = await api.api
    .organizations({ id: orgId })
    ['public-key'].post();

  if (error) {
    throw new Error(edenErrorMessage(error, fallbackError));
  }

  return data as { apiKey: string };
}

export function useApiKeyMutation(orgId: string) {
  const queryClient = useQueryClient();
  const { t } = useI18n();

  const {
    mutateAsync: regenerateKey,
    isPending: isPendingRegenerateKey,
    error: regenerateKeyError
  } = useMutation({
    mutationFn: () =>
      postRegenerateKey(
        orgId,
        t('admin_org_settings_api_key_toast_regenerate_error')
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organization', orgId] });
      toast.success(t('admin_org_settings_api_key_toast_regenerate_success'));
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  return {
    regenerateKey,
    isPendingRegenerateKey,
    regenerateKeyError
  };
}
