'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { useI18n } from '@/packages/plugins/i18n';
import { Button } from '@/packages/ui/core-components/button';
import { Input } from '@/packages/ui/core-components/input';
import { InputWrapper } from '@/packages/ui/core-components/input-wrapper';
import { useSetup } from '../_hooks/use-setup';
import { type SetupSchema, setupSchema } from '../_validators/setup';

export function SetupForm() {
  const { t } = useI18n();
  const [isPending, startTransition] = useTransition();
  const { runSetup } = useSetup();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors }
  } = useForm<SetupSchema>({
    resolver: zodResolver(setupSchema)
  });

  function onSubmit(data: SetupSchema) {
    startTransition(async () => {
      try {
        await runSetup(data);
      } catch (error) {
        setError('root', {
          message:
            error instanceof Error ? error.message : t('setup_error_generic')
        });
      }
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
      <InputWrapper>
        <Input
          label={t('setup_field_name')}
          type="text"
          error={errors.name?.message ? t(errors.name.message) : undefined}
          {...register('name')}
        />
      </InputWrapper>
      <InputWrapper>
        <Input
          label={t('setup_field_email')}
          type="email"
          error={errors.email?.message ? t(errors.email.message) : undefined}
          {...register('email')}
        />
      </InputWrapper>
      {errors.root && (
        <p className="text-sm text-destructive">{errors.root.message}</p>
      )}
      <Button type="submit" handling={isPending}>
        {t('setup_submit')}
      </Button>
    </form>
  );
}
