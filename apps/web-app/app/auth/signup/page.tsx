import type { Metadata } from 'next';
import { Suspense } from 'react';
import { getI18n } from '@/app/admin/_i18n/server';
import { SignUpForm } from '../_components/sign-up-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('metadata_auth_signup_title') };
}

export default function SignUpPage() {
  return (
    <div className="mx-auto w-full max-w-sm">
      <Suspense>
        <SignUpForm />
      </Suspense>
    </div>
  );
}
