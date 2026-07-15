import type { LanguageCode } from '@repo/contracts/languages';
import { AppPageContent } from '@repo/ui/app-components/app-page-content';
import { AppPageHeader } from '@repo/ui/app-components/app-page-header';
import { PageSectionHeader } from '@repo/ui/app-components/page-section-header';
import type { Metadata } from 'next';
import { getI18n } from '@/app/admin/_i18n/server';
import { requireSession } from '@/lib/auth-guards';
import { backendGetJson } from '@/lib/server-api';
import { PreferencesCard } from './_components/preferences-card';
import { ProfileCard } from './_components/profile-card';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('admin_account_metadata_title') };
}

export default async function AccountPage() {
  const session = await requireSession('/admin/account');
  const { t, locale } = await getI18n();

  const metadata = await backendGetJson<{ locale?: LanguageCode }>(
    '/api/account/metadata'
  );
  const initialLocale = metadata?.locale ?? locale;

  return (
    <>
      <AppPageHeader breadcrumbs={[{ label: t('admin_account_breadcrumb') }]} />
      <PageSectionHeader
        eyebrow={t('admin_account_section_eyebrow')}
        title={t('admin_account_section_title')}
        description={t('admin_account_section_description')}
      />
      <AppPageContent paddingX={false} paddingY={false}>
        <div className="flex flex-col gap-6 p-6 max-w-2xl">
          <ProfileCard
            name={session!.user.name}
            email={session!.user.email}
            avatar={session!.user.image ?? ''}
            initials={session!.user.initials}
          />
          <PreferencesCard initialLocale={initialLocale} />
        </div>
      </AppPageContent>
    </>
  );
}
