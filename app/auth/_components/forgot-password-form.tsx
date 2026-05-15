'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheckIcon } from 'lucide-react';
import Link from 'next/link';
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

const forgotPasswordSchema = z.object({
  email: z.string().email('auth_login_email_validation_invalid')
});

type ForgotPasswordSchema = z.infer<typeof forgotPasswordSchema>;

export function ForgotPasswordForm() {
  const { t } = useI18n();
  const [isPending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);
  const [sentEmail, setSentEmail] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors }
  } = useForm<ForgotPasswordSchema>({
    resolver: zodResolver(forgotPasswordSchema)
  });

  function onSubmit(data: ForgotPasswordSchema) {
    startTransition(async () => {
      const { error } = await authClient.forgetPassword({
        email: data.email,
        redirectTo: '/auth/reset-password'
      });

      if (error) {
        setError('root', {
          message: error.message ?? t('auth_login_error_send_failed')
        });
        return;
      }

      setSentEmail(data.email);
      setSent(true);
    });
  }

  if (sent) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted">
              <MailCheckIcon className="size-6 text-muted-foreground" />
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium">{t('auth_sent_title')}</p>
              <p className="text-sm text-muted-foreground">
                {t('auth_forgot_password_sent_body', { email: sentEmail })}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t('auth_forgot_password_title')}</CardTitle>
          <CardDescription>
            {t('auth_forgot_password_description')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <InputWrapper>
              <Input
                label={t('auth_login_email_label')}
                type="email"
                placeholder={t('auth_login_email_placeholder')}
                error={
                  errors.email?.message ? t(errors.email.message) : undefined
                }
                {...register('email')}
              />
            </InputWrapper>
            {errors.root && (
              <p className="text-sm text-destructive">{errors.root.message}</p>
            )}
            <Button type="submit" size="lg" handling={isPending}>
              {t('auth_forgot_password_submit')}
            </Button>
          </form>
        </CardContent>
      </Card>
      <p className="text-center text-sm text-muted-foreground">
        <Link href="/auth/login" className="text-foreground underline">
          {t('auth_forgot_password_back_to_login')}
        </Link>
      </p>
    </div>
  );
}
