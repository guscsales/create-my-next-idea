import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getI18n } from '@/app/admin/_i18n/server';
import { ForgotPasswordForm } from '../_components/forgot-password-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('metadata_auth_forgot_password_title') };
}

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto w-full max-w-sm">
      <Suspense>
        <ForgotPasswordForm />
      </Suspense>
    </div>
  );
}
