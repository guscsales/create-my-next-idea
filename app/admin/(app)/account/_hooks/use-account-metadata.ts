'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import type { LanguageCode } from '@/packages/factory/languages';
import type { UserMetadata } from '@/packages/factory/metadata/models/user-metadata';
import { useI18n } from '@/packages/plugins/i18n';
import { toast } from '@/packages/ui/core-components/toaster';

async function _putAccountMetadata(
  body: { locale: LanguageCode },
  fallbackError: string
): Promise<UserMetadata> {
  const response = await fetch('/api/account/metadata', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const error = await response.json();
    const message =
      typeof error?.error === 'string' ? error.error : fallbackError;
    throw new Error(message);
  }

  return response.json();
}

export function useAccountMetadata() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useI18n();

  const {
    mutateAsync: updateAccountMetadata,
    isPending: isPendingUpdateAccountMetadata,
    error: updateAccountMetadataError
  } = useMutation({
    mutationFn: (input: { locale: LanguageCode }) =>
      _putAccountMetadata(input, t('admin_account_toast_update_error')),
    onSuccess: () => {
      toast.success(t('admin_account_toast_update_success'));
      queryClient.invalidateQueries({ queryKey: ['account-metadata'] });
      router.refresh();
    },
    onError: (error) => {
      toast.error(error.message);
    }
  });

  return {
    updateAccountMetadata,
    isPendingUpdateAccountMetadata,
    updateAccountMetadataError
  };
}
