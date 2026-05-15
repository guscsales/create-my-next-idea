'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2Icon } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { authClient } from '@/packages/plugins/auth/auth-client';
import { useI18n } from '@/packages/plugins/i18n';
import { Button } from '@/packages/ui/core-components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/packages/ui/core-components/card';
import { Input } from '@/packages/ui/core-components/input';
import { InputWrapper } from '@/packages/ui/core-components/input-wrapper';

const resetPasswordSchema = z
  .object({
    password: z.string().min(8, 'auth_signup_password_validation_min'),
    confirmPassword: z.string()
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'auth_signup_password_mismatch',
    path: ['confirmPassword']
  });

type ResetPasswordSchema = z.infer<typeof resetPasswordSchema>;

export function ResetPasswordForm() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [isPending, startTransition] = useTransition();
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors }
  } = useForm<ResetPasswordSchema>({
    resolver: zodResolver(resetPasswordSchema)
  });

  function onSubmit(data: ResetPasswordSchema) {
    if (!token) {
      setError('root', {
        message: t('auth_reset_password_error_invalid_token')
      });
      return;
    }

    startTransition(async () => {
      const { error } = await authClient.resetPassword({
        newPassword: data.password,
        token
      });

      if (error) {
        setError('root', {
          message: error.message ?? t('auth_reset_password_error_expired')
        });
        return;
      }

      setSuccess(true);
    });
  }

  if (success) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted">
              <CheckCircle2Icon className="size-6 text-muted-foreground" />
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium">
                {t('auth_reset_password_success')}
              </p>
            </div>
            <Link
              href="/auth/login"
              className="text-sm text-foreground underline"
            >
              {t('auth_forgot_password_back_to_login')}
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!token) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-sm text-destructive text-center">
            {t('auth_reset_password_error_invalid_token')}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('auth_reset_password_title')}</CardTitle>
          <CardDescription>
            {t('auth_reset_password_description')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <InputWrapper>
              <Input
                label={t('auth_signup_password_label')}
                type="password"
                placeholder={t('auth_signup_password_placeholder')}
                error={
                  errors.password?.message
                    ? t(errors.password.message)
                    : undefined
                }
                {...register('password')}
              />
            </InputWrapper>
            <InputWrapper>
              <Input
                label={t('auth_signup_confirm_password_label')}
                type="password"
                placeholder={t('auth_signup_confirm_password_placeholder')}
                error={
                  errors.confirmPassword?.message
                    ? t(errors.confirmPassword.message)
                    : undefined
                }
                {...register('confirmPassword')}
              />
            </InputWrapper>
            {errors.root && (
              <p className="text-sm text-destructive">{errors.root.message}</p>
            )}
            <Button type="submit" size="lg" handling={isPending}>
              {t('auth_reset_password_submit')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
