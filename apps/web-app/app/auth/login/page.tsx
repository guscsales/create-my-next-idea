import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getI18n } from '@/app/admin/_i18n/server';
import { SignInForm } from '../_components/sign-in-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('metadata_auth_login_title') };
}

export default function LoginPage() {
  return (
    <div className="mx-auto w-full max-w-sm">
      <Suspense>
        <SignInForm />
      </Suspense>
    </div>
  );
}
