import type { Metadata } from 'next';
import { getI18n } from '@/app/admin/_i18n/server';
import { requireAbility } from '@/packages/plugins/auth/auth-guard';
import { AppPageContent } from '@/packages/ui/app-components/app-page-content';
import { AppPageHeader } from '@/packages/ui/app-components/app-page-header';
import { PageSectionHeader } from '@/packages/ui/app-components/page-section-header';
import { AddUserButton } from './_components/add-user-button';
import { UsersDataTable } from './_components/users-data-table';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t('metadata_admin_users_title')
  };
}

export default async function AdminUsersPage() {
  await requireAbility('manage', 'User', '/admin');
  const { t } = await getI18n();
  return (
    <div className="flex flex-col">
      <AppPageHeader breadcrumbs={[{ label: t('admin_users_breadcrumb') }]} />
      <PageSectionHeader
        eyebrow={t('admin_users_section_eyebrow')}
        title={t('admin_users_section_title')}
        description={t('admin_users_section_description')}
        actions={<AddUserButton />}
      />
      <AppPageContent paddingX={false} paddingY={false}>
        <UsersDataTable />
      </AppPageContent>
    </div>
  );
}
