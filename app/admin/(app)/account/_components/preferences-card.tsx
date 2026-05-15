'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTransition } from 'react';
import { useForm } from 'react-hook-form';
import {
  DEFAULT_LANGUAGE_CODE,
  LANGUAGE_CODES,
  LANGUAGES,
  type LanguageCode
} from '@/packages/factory/languages';
import { useI18n } from '@/packages/plugins/i18n';
import { Button } from '@/packages/ui/core-components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/packages/ui/core-components/card';
import {
  FormGroup,
  FormGroupContent
} from '@/packages/ui/core-components/form-group';
import { InputSelect } from '@/packages/ui/core-components/input-select';
import { useAccountMetadata } from '../_hooks/use-account-metadata';
import {
  type AccountPreferencesSchema,
  accountPreferencesSchema
} from '../_validators/account-preferences';

interface PreferencesCardProps {
  initialLocale: LanguageCode;
}

const localeOptions = LANGUAGE_CODES.map((code) => ({
  label: LANGUAGES[code].name,
  value: code
}));

export function PreferencesCard({ initialLocale }: PreferencesCardProps) {
  const { t } = useI18n();
  const [isPending, startTransition] = useTransition();
  const { updateAccountMetadata } = useAccountMetadata();

  const {
    control,
    handleSubmit,
    reset,
    formState: { isDirty, errors }
  } = useForm<AccountPreferencesSchema>({
    resolver: zodResolver(accountPreferencesSchema),
    defaultValues: {
      locale: initialLocale ?? DEFAULT_LANGUAGE_CODE
    }
  });

  function onSubmit(data: AccountPreferencesSchema) {
    startTransition(async () => {
      try {
        await updateAccountMetadata({ locale: data.locale as LanguageCode });
        reset(data);
      } catch {
        // toasts handled inside the hook
      }
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Card>
        <CardHeader>
          <CardTitle>{t('admin_account_preferences_title')}</CardTitle>
          <CardDescription>
            {t('admin_account_preferences_description')}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <FormGroup>
            <FormGroupContent>
              <InputSelect
                name="locale"
                control={control}
                label={t('admin_account_preferences_locale_label')}
                placeholder={t('admin_account_preferences_locale_placeholder')}
                options={localeOptions}
                error={
                  errors.locale?.message ? t(errors.locale.message) : undefined
                }
              />
            </FormGroupContent>
          </FormGroup>
        </CardContent>

        <CardFooter className="justify-end">
          <Button type="submit" handling={isPending} disabled={!isDirty}>
            {t('admin_common_save')}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
