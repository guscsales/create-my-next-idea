import type { Metadata } from 'next';
import { getI18n } from '@/app/admin/_i18n/server';
import { requireAbility } from '@/packages/plugins/auth/auth-guard';
import { AppPageContent } from '@/packages/ui/app-components/app-page-content';
import { AppPageHeader } from '@/packages/ui/app-components/app-page-header';
import { PageSectionHeader } from '@/packages/ui/app-components/page-section-header';
import { AddOrganizationButton } from './_components/add-organization-button';
import { OrganizationsDataTable } from './_components/organizations-data-table';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t('metadata_admin_orgs_title')
  };
}

export default async function AdminOrganizationsPage() {
  await requireAbility('manage', 'Organization', '/admin');
  const { t } = await getI18n();
  return (
    <div className="flex flex-col">
      <AppPageHeader breadcrumbs={[{ label: t('admin_orgs_breadcrumb') }]} />
      <PageSectionHeader
        eyebrow={t('admin_orgs_section_eyebrow')}
        title={t('admin_orgs_section_title')}
        description={t('admin_orgs_section_description')}
        actions={<AddOrganizationButton />}
      />
      <AppPageContent paddingX={false} paddingY={false}>
        <OrganizationsDataTable />
      </AppPageContent>
    </div>
  );
}
