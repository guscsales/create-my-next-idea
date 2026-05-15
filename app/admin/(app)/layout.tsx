import { BuildingIcon, UsersIcon } from 'lucide-react';
import { cookies, headers } from 'next/headers';
import { getI18n } from '@/app/admin/_i18n/server';
import { AdminSidebar } from '@/app/admin/(app)/_components/admin-sidebar';
import { PLANS } from '@/packages/factory/plans';
import {
  requireBillingActive,
  requireSession
} from '@/packages/plugins/auth/auth-guard';
import type {
  AppAction,
  AppSubject,
  UserRole
} from '@/packages/plugins/authorization';
import { defineAbilitiesFor } from '@/packages/plugins/authorization';
import { AbilityProvider } from '@/packages/plugins/authorization/ability-provider';
import {
  SidebarInset,
  SidebarProvider
} from '@/packages/ui/core-components/sidebar';

type NavItemWithAbility = {
  title: string;
  url: string;
  icon: React.ReactNode;
  subject: AppSubject;
  action: AppAction;
};

export default async function AdminAppLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession('/admin');
  const headerList = await headers();
  const pathname = headerList.get('x-pathname') ?? '/admin';
  await requireBillingActive(pathname);

  const userRole = (session!.user.role ?? 'user') as UserRole;
  const ability = defineAbilitiesFor(userRole);
  const cookieStore = await cookies();
  const sidebarOpen = cookieStore.get('sidebar_state')?.value !== 'false';
  const { t } = await getI18n();

  const allNavItems: NavItemWithAbility[] = [
    {
      title: t('admin_nav_all_orgs'),
      url: '/admin/organizations',
      icon: <BuildingIcon />,
      subject: 'Organization',
      action: 'manage'
    },
    {
      title: t('admin_nav_all_users'),
      url: '/admin/users',
      icon: <UsersIcon />,
      subject: 'User',
      action: 'manage'
    }
  ];

  const navMain = allNavItems
    .filter((item) => ability.can(item.action, item.subject))
    .map(({ subject, action, ...rest }) => rest);

  const planInfo = session!.organization
    ? (() => {
        const planId = session!.organization!.plan;
        return {
          planLabel: PLANS[planId].i18n.nameKey,
          planStatus: session!.organization!.planStatus,
          isTrial: planId === 'trial',
          daysLeftOnTrial: session!.organization!.daysLeftOnTrial
        };
      })()
    : undefined;

  return (
    <AbilityProvider role={userRole}>
      <SidebarProvider
        defaultOpen={sidebarOpen}
        className="h-dvh overflow-hidden"
      >
        <AdminSidebar
          user={{
            name: session!.user.name,
            email: session!.user.email,
            avatar: session!.user.image ?? '',
            initials: session!.user.initials
          }}
          navMain={navMain}
          planInfo={planInfo}
          activeOrganizationId={
            (session!.session as { activeOrganizationId?: string })
              .activeOrganizationId ?? null
          }
        />
        <SidebarInset className="overflow-auto @container">
          {children}
        </SidebarInset>
      </SidebarProvider>
    </AbilityProvider>
  );
}
