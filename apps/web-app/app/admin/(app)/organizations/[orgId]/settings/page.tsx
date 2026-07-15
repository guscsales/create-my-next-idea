import type { OrganizationMetadata } from '@repo/contracts';
import type { BusinessOffer } from '@repo/db/schemas';
import { AppPageContent } from '@repo/ui/app-components/app-page-content';
import { AppPageHeader } from '@repo/ui/app-components/app-page-header';
import { PageSectionHeader } from '@repo/ui/app-components/page-section-header';
import type { Metadata } from 'next';
import { getI18n } from '@/app/admin/_i18n/server';
import { backendGetJson } from '@/lib/server-api';
import { ApiKeyCard } from './_components/api-key-card';
import { DangerZoneCard } from './_components/danger-zone-card';
import { GeneralSettingsForm } from './_components/general-settings-form';

type OrganizationWithMetadata = {
  name: string;
  businessDescription: string | null;
  businessOffers?: BusinessOffer[] | null;
  metadata: OrganizationMetadata;
};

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

  const [organization, apiKeyData] = await Promise.all([
    backendGetJson<OrganizationWithMetadata>(`/api/organizations/${orgId}`),
    backendGetJson<{ apiKey: string }>(`/api/organizations/${orgId}/public-key`)
  ]);
  const orgMetadata = (organization?.metadata ?? {}) as OrganizationMetadata;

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
          <ApiKeyCard orgId={orgId} initialApiKey={apiKeyData?.apiKey ?? ''} />
          <DangerZoneCard orgId={orgId} organizationName={organization?.name} />
        </div>
      </AppPageContent>
    </>
  );
}
