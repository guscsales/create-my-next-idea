import type { UserRole } from '@repo/contracts/authorization';
import { redirect } from 'next/navigation';
import { requireSession } from '@/lib/auth-guards';
import { backendGetJson } from '@/lib/server-api';

type UserOrganization = { organizationId: string };

export default async function AdminPage() {
  const session = await requireSession('/admin');
  const userRole = (session!.user.role ?? 'user') as UserRole;

  if (userRole === 'admin') {
    redirect('/admin/organizations');
  }

  const orgs =
    (await backendGetJson<UserOrganization[]>(
      `/api/users/${session!.user.id}/organizations`
    )) ?? [];
  if (orgs.length > 0) {
    redirect(`/admin/organizations/${orgs[0].organizationId}/contents`);
  }

  redirect('/admin/no-organization');
}
