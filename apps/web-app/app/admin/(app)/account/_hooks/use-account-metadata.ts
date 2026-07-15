'use client';

import type { LanguageCode } from '@legacy/factory/languages';
import type { UserMetadata } from '@repo/contracts';
import { toast } from '@repo/ui/core-components/toaster';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api, edenErrorMessage } from '@/lib/api';
import { setLocaleCookieClient, useI18n } from '@/lib/i18n';

type AccountMetadataResult = UserMetadata & { locale: LanguageCode };

async function _putAccountMetadata(
  body: { locale: LanguageCode },
  fallbackError: string
): Promise<AccountMetadataResult> {
  const { data, error } = await api.api.account.metadata.put(body);

  if (error) {
    throw new Error(edenErrorMessage(error, fallbackError));
  }

  return data as unknown as AccountMetadataResult;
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
    onSuccess: (data) => {
      // Locale carry-forward (deferred from T12): the backend now returns the
      // resolved locale instead of setting the cookie itself. Mirror the legacy
      // route by writing the admin locale cookie web-app-side.
      if (data?.locale) {
        setLocaleCookieClient(data.locale);
      }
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
