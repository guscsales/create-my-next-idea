import type { Metadata } from 'next';
import { getI18n } from '@/app/admin/_i18n/server';
import { requireAbility } from '@/packages/plugins/auth/auth-guard';
import { AppPageContent } from '@/packages/ui/app-components/app-page-content';
import { AppPageHeader } from '@/packages/ui/app-components/app-page-header';
import { PageSectionHeader } from '@/packages/ui/app-components/page-section-header';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('metadata_admin_dashboard_title') };
}

export default async function AdminDashboardPage() {
  const session = await requireAbility('read', 'Dashboard', '/admin');
  const { t } = await getI18n();

  return (
    <>
      <AppPageHeader
        breadcrumbs={[{ label: t('admin_dashboard_breadcrumb') }]}
      />
      <PageSectionHeader
        eyebrow={t('admin_dashboard_section_eyebrow')}
        title={t('admin_dashboard_section_title')}
        description={t('admin_dashboard_section_description')}
      />
      <AppPageContent>
        <p>{t('admin_dashboard_welcome', { name: session!.user.name })}</p>
      </AppPageContent>
    </>
  );
}
