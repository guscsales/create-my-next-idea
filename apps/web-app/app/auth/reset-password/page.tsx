import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getI18n } from '@/app/admin/_i18n/server';
import { ResetPasswordForm } from '../_components/reset-password-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('metadata_auth_reset_password_title') };
}

export default function ResetPasswordPage() {
  return (
    <div className="mx-auto w-full max-w-sm">
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
