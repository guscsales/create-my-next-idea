'use client';

import type { AppAction, AppSubject } from '@repo/contracts/authorization';
import { useAbility } from '@repo/ui/app-components/ability-provider';
import {
  AppSidebar,
  type NavItem,
  type NavOrganization
} from '@repo/ui/app-components/app-sidebar';
import type { NavUserPlanInfo } from '@repo/ui/app-components/nav-user';
import { SettingsIcon, UsersIcon } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { useI18n } from '@/lib/i18n';
import { useOrganization } from '../organizations/_hooks/use-organization';

interface AdminSidebarProps {
  user: {
    name: string;
    email: string;
    avatar: string;
    initials: string;
  };
  navMain: NavItem[];
  planInfo?: NavUserPlanInfo;
  activeOrganizationId?: string | null;
}

type OrgNavItem = NavItem & {
  subject: AppSubject;
  action: AppAction;
};

function extractOrgId(pathname: string): string | null {
  const match = pathname.match(/^\/admin\/organizations\/([^/]+)/);
  return match ? match[1] : null;
}

export function AdminSidebar({
  user,
  navMain,
  planInfo,
  activeOrganizationId
}: AdminSidebarProps) {
  const pathname = usePathname();
  const ability = useAbility();
  const { t } = useI18n();
  const orgIdFromUrl = extractOrgId(pathname);
  const orgId = orgIdFromUrl ?? activeOrganizationId ?? null;
  const { organization } = useOrganization(orgId);
  const orgName = organization?.name ?? null;

  const allOrgNavItems: OrgNavItem[] = orgId
    ? [
        {
          title: t('admin_nav_users'),
          url: `/admin/organizations/${orgId}/users`,
          icon: <UsersIcon />,
          isActive: pathname.startsWith(`/admin/organizations/${orgId}/users`),
          subject: 'User',
          action: 'read'
        },
        {
          title: t('admin_nav_settings'),
          url: `/admin/organizations/${orgId}/settings`,
          icon: <SettingsIcon />,
          isActive: pathname.startsWith(
            `/admin/organizations/${orgId}/settings`
          ),
          subject: 'Settings',
          action: 'read'
        }
      ]
    : [];

  const filteredOrgItems = allOrgNavItems
    .filter((item) => ability.can(item.action, item.subject))
    .map(({ subject, action, ...rest }) => rest);

  const isAdmin = ability.can('manage', 'all');
  const navOrganization: NavOrganization | undefined =
    orgId && filteredOrgItems.length > 0
      ? {
          name: isAdmin && orgName ? orgName : undefined,
          items: filteredOrgItems
        }
      : undefined;

  return (
    <AppSidebar
      user={user}
      navMain={navMain}
      navMainLabel={isAdmin ? t('admin_nav_section_admin') : undefined}
      navOrganization={navOrganization}
      navOrganizationFallbackLabel={t('admin_nav_section_workspace')}
      settingsHref="/admin/account"
      billingHref="/admin/billing"
      navUserPlanInfo={planInfo}
      navUserLabels={{
        settings: t('admin_nav_user_settings'),
        subscription: t('admin_nav_user_subscription'),
        logOut: t('admin_nav_user_log_out'),
        planEyebrow: t('admin_nav_user_plan_eyebrow'),
        capletTrial: t('admin_nav_user_caplet_trial'),
        capletPastDue: t('admin_nav_user_caplet_past_due'),
        capletCanceled: t('admin_nav_user_caplet_canceled'),
        capletUnpaid: t('admin_nav_user_caplet_unpaid'),
        pillActive: t('admin_nav_user_pill_active'),
        pillPastDue: t('admin_nav_user_pill_past_due'),
        pillCanceled: t('admin_nav_user_pill_canceled'),
        pillUnpaid: t('admin_nav_user_pill_unpaid')
      }}
      onLogout={async () => {
        await authClient.signOut();
      }}
    />
  );
}
