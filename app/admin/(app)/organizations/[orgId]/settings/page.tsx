import type { Metadata } from 'next';
import { getI18n } from '@/app/admin/_i18n/server';
import type { OrganizationMetadata } from '@/packages/factory/metadata/models/organization-metadata';
import { getMetadataByRelation } from '@/packages/factory/metadata/services/metadata-service';
import { getOrganizationById } from '@/packages/factory/organizations/services/organization-service';
import { AppPageContent } from '@/packages/ui/app-components/app-page-content';
import { AppPageHeader } from '@/packages/ui/app-components/app-page-header';
import { PageSectionHeader } from '@/packages/ui/app-components/page-section-header';
import { ApiKeyCard } from './_components/api-key-card';
import { DangerZoneCard } from './_components/danger-zone-card';
import { GeneralSettingsForm } from './_components/general-settings-form';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('metadata_admin_org_settings_title') };
}

export default async function OrganizationSettingsPage({
  params
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const { t } = await getI18n();

  const [organization, orgMetadata] = await Promise.all([
    getOrganizationById(orgId),
    getMetadataByRelation(
      orgId,
      'organization'
    ) as Promise<OrganizationMetadata>
  ]);

  return (
    <>
      <AppPageHeader
        breadcrumbs={[{ label: t('admin_org_settings_breadcrumb') }]}
      />
      <PageSectionHeader
        eyebrow={t('admin_org_settings_section_eyebrow')}
        title={t('admin_org_settings_section_title')}
        description={t('admin_org_settings_section_description')}
      />
      <AppPageContent paddingX={false} paddingY={false}>
        <div className="flex flex-col gap-6 p-6 max-w-2xl">
          <GeneralSettingsForm
            orgId={orgId}
            initialOrganization={organization}
            initialMetadata={orgMetadata}
          />
          <ApiKeyCard
            orgId={orgId}
            initialApiKey={organization?.apiKey ?? ''}
          />
          <DangerZoneCard orgId={orgId} organizationName={organization?.name} />
        </div>
      </AppPageContent>
    </>
  );
}
