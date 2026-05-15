import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getOrganizationById } from '@/packages/factory/organizations/services/organization-service';

type Params = Promise<{ orgId: string }>;

export async function generateMetadata({
  params
}: {
  params: Params;
}): Promise<Metadata> {
  const { orgId } = await params;
  const organization = await getOrganizationById(orgId);

  if (!organization) {
    return {};
  }

  return {
    title: {
      default: `${organization.name} Create My Next Idea`,
      template: `%s · ${organization.name} · Create My Next Idea`
    },
    description: null,
    robots: {
      index: false,
      follow: false
    }
  };
}

export default async function OrganizationNestedLayout({
  children,
  params
}: {
  children: React.ReactNode;
  params: Params;
}) {
  const { orgId } = await params;
  const organization = await getOrganizationById(orgId);

  if (!organization) {
    notFound();
  }

  return children;
}
