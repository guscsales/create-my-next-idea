import type { Metadata } from 'next';
import { getI18n } from '@/app/admin/_i18n/server';
import { AddUserButton } from '@/app/admin/(app)/users/_components/add-user-button';
import { AppPageContent } from '@/packages/ui/app-components/app-page-content';
import { AppPageHeader } from '@/packages/ui/app-components/app-page-header';
import { PageSectionHeader } from '@/packages/ui/app-components/page-section-header';
import { OrgUsersDataTable } from './_components/org-users-data-table';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t('metadata_admin_org_users_title')
  };
}

export default async function OrganizationUsersPage({
  params
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const { t } = await getI18n();

  return (
    <>
      <AppPageHeader
        breadcrumbs={[{ label: t('admin_org_users_breadcrumb') }]}
      />
      <PageSectionHeader
        eyebrow={t('admin_org_users_section_eyebrow')}
        title={t('admin_org_users_section_title')}
        description={t('admin_org_users_section_description')}
        actions={<AddUserButton />}
      />
      <AppPageContent paddingX={false} paddingY={false}>
        <OrgUsersDataTable orgId={orgId} />
      </AppPageContent>
    </>
  );
}
