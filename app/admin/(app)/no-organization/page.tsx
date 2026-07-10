import { AppPageContent } from '@repo/ui/app-components/app-page-content';
import { AppPageHeader } from '@repo/ui/app-components/app-page-header';
import { PageSectionHeader } from '@repo/ui/app-components/page-section-header';
import type { Metadata } from 'next';
import { getI18n } from '@/app/admin/_i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('metadata_admin_no_organization_title') };
}

export default async function NoOrganizationPage() {
  const { t } = await getI18n();

  return (
    <>
      <AppPageHeader breadcrumbs={[{ label: t('admin_no_org_breadcrumb') }]} />
      <PageSectionHeader
        eyebrow={t('admin_no_org_section_eyebrow')}
        title={t('admin_no_org_section_title')}
        description={t('admin_no_org_section_description')}
      />
      <AppPageContent>
        <p>{t('admin_no_org_body')}</p>
      </AppPageContent>
    </>
  );
}
