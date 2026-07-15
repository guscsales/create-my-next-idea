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
import { useForm } from 'react-hook-form';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { type I18nLanguage, setLocaleCookieClient, useI18n } from '@/lib/i18n';
import { type LoginSchema, loginSchema } from '../_validators/login-validator';

const isPasswordMode = cmniConfig.loginType === 'emailAndPassword';

function encodeOAuthQuery(query: string) {
  return btoa(query).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Locale carry-forward on login (deferred from the backend): the legacy Better
 * Auth `session.create.after` hook synced the user's stored locale into the
 * admin + www cookies. That side effect can't live on the frontend-only backend
 * anymore, so after a successful password sign-in we read the resolved locale
 * from the backend and write the cookies web-app-side. Best-effort — on failure
 * `getLocale` still falls back to Accept-Language negotiation.
 */
async function _syncLocaleCookieOnLogin() {
  try {
    const { data } = await api.api.account.metadata.get();
    const locale = (data as { locale?: I18nLanguage } | null)?.locale;
    if (locale) {
      setLocaleCookieClient(locale, ['admin', 'www']);
    }
  } catch {
    // best-effort
  }
}

export function SignInForm() {
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isOAuthFlow = searchParams.has('client_id') && searchParams.has('sig');
  const redirectTo = isOAuthFlow
    ? `/auth/oauth-resume/${encodeOAuthQuery(searchParams.toString())}`
    : searchParams.get('r') || '/';
  const [isPending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);
  const [sentEmail, setSentEmail] = useState('');

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors }
  } = useForm<LoginSchema>({
    resolver: zodResolver(loginSchema)
  });

  function onSubmit(data: LoginSchema) {
    startTransition(async () => {
      if (isPasswordMode) {
        const { error } = await authClient.signIn.email({
          email: data.email,
          password: data.password!,
          callbackURL: redirectTo
        });

        if (error) {
          setError('root', {
            message: error.message ?? t('auth_login_error_invalid_credentials')
          });
          return;
        }

        await _syncLocaleCookieOnLogin();
        router.push(redirectTo);
        return;
      }

      const { error } = await authClient.signIn.magicLink({
        email: data.email,
        callbackURL: redirectTo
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
          <CardTitle>{t('auth_login_title')}</CardTitle>
          <CardDescription>
            {isPasswordMode
              ? t('auth_login_description_password')
              : t('auth_login_description')}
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
            {isPasswordMode && (
              <InputWrapper>
                <Input
                  label={t('auth_login_password_label')}
                  type="password"
                  placeholder={t('auth_login_password_placeholder')}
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
              <div className="flex justify-end">
                <Link
                  href="/auth/forgot-password"
                  className="text-sm text-muted-foreground hover:text-foreground underline cursor-pointer"
                >
                  {t('auth_login_forgot_password')}
                </Link>
              </div>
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
        {t('auth_login_no_account')}{' '}
        <Link href="/auth/signup" className="text-foreground underline">
          {t('auth_login_sign_up')}
        </Link>
      </p>
    </div>
  );
}
