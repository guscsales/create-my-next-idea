'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useI18n } from '@/packages/plugins/i18n';
import { toast } from '@/packages/ui/core-components/toaster';

async function postRegenerateKey(orgId: string, fallbackError: string) {
  const response = await fetch(`/api/organizations/${orgId}/public-key`, {
    method: 'POST'
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error ?? fallbackError);
  }

  return response.json() as Promise<{ apiKey: string }>;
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
