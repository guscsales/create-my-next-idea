import { listUserOrganizations } from '@legacy/factory/users/services/user-organization-service';
import { requireSession } from '@legacy/plugins/auth/auth-guard';
import type { UserRole } from '@repo/contracts/authorization';
import { redirect } from 'next/navigation';

export default async function AdminPage() {
  const session = await requireSession('/admin');
  const userRole = (session!.user.role ?? 'user') as UserRole;

  if (userRole === 'admin') {
    redirect('/admin/organizations');
  }

  const orgs = await listUserOrganizations(session!.user.id);
  if (orgs.length > 0) {
    redirect(`/admin/organizations/${orgs[0].organizationId}/contents`);
  }

  redirect('/admin/no-organization');
}
