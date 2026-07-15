'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { cmniConfig } from '@repo/config';
import { Button } from '@repo/ui/core-components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@repo/ui/core-components/card';
import { Input } from '@repo/ui/core-components/input';
import { InputWrapper } from '@repo/ui/core-components/input-wrapper';
import { MailCheckIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import { type Resolver, useForm } from 'react-hook-form';
import { useI18n } from '@/lib/i18n';
import {
  type SignupSchema,
  signupSchema
} from '../_validators/signup-validator';

const isPasswordMode = cmniConfig.loginType === 'emailAndPassword';

export function SignUpForm() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get('r') || '/admin';
  const [isPending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);
  const [sentEmail, setSentEmail] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors }
  } = useForm<SignupSchema>({
    // `signupSchema` is chosen at runtime from `cmniConfig.loginType`
    // (password schema in emailAndPassword mode, base schema otherwise), so its
    // static type is a union that TS widens to the base shape. The form always
    // works in `SignupSchema` terms and the password inputs only render in
    // password mode, so cast the resolver to keep runtime validation intact.
    resolver: zodResolver(signupSchema) as unknown as Resolver<SignupSchema>
  });

  function onSubmit(data: SignupSchema) {
    startTransition(async () => {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/auth/signup`,
        {
          method: 'POST',
          // Send/receive the cross-subdomain session cookie so the backend's
          // auto-login `Set-Cookie` (email/password mode) lands in the browser.
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            email: data.email,
            name: data.name,
            organizationName: data.organizationName.trim(),
            locale,
            callbackURL: redirectTo,
            ...(isPasswordMode && { password: data.password })
          })
        }
      );

      if (response.status === 409) {
        setError('email', {
          message: 'auth_signup_error_email_taken'
        });
        return;
      }

      if (!response.ok) {
        setError('root', {
          message: t('auth_login_error_send_failed')
        });
        return;
      }

      if (isPasswordMode) {
        router.push(redirectTo);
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
                {t('auth_sent_body', { email: sentEmail })}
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
          <CardTitle>{t('auth_signup_title')}</CardTitle>
          <CardDescription>{t('auth_signup_description')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <InputWrapper>
              <Input
                label={t('auth_signup_organization_label')}
                placeholder={t('auth_signup_organization_placeholder')}
                error={
                  errors.organizationName?.message
                    ? t(errors.organizationName.message)
                    : undefined
                }
                {...register('organizationName')}
              />
            </InputWrapper>
            <InputWrapper>
              <Input
                label={t('auth_signup_full_name_label')}
                placeholder={t('auth_signup_full_name_placeholder')}
                error={
                  errors.name?.message ? t(errors.name.message) : undefined
                }
                {...register('name')}
              />
            </InputWrapper>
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
            {isPasswordMode && (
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
            )}
            {isPasswordMode && (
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
            )}
            {errors.root && (
              <p className="text-sm text-destructive">{errors.root.message}</p>
            )}
            <Button type="submit" size="lg" handling={isPending}>
              {t('auth_login_submit')}
            </Button>
          </form>
        </CardContent>
      </Card>
      <p className="text-center text-sm text-muted-foreground">
        {t('auth_signup_already_have_account')}{' '}
        <Link href="/auth/login" className="text-foreground underline">
          {t('auth_signup_sign_in')}
        </Link>
      </p>
    </div>
  );
}
