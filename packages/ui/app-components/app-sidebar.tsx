'use client';

import type React from 'react';
import { NavMain } from '@/packages/ui/app-components/nav-main';
import {
  NavUser,
  type NavUserLabels,
  type NavUserPlanInfo
} from '@/packages/ui/app-components/nav-user';
import { TeamSwitcher } from '@/packages/ui/app-components/team-switcher';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator
} from '@/packages/ui/core-components/sidebar';

export type NavItem = {
  title: string;
  url: string;
  icon?: React.ReactNode;
  isActive?: boolean;
  items?: {
    title: string;
    url: string;
  }[];
};

export interface NavOrganization {
  name?: string;
  items: NavItem[];
}

interface AppSidebarProps extends React.ComponentProps<typeof Sidebar> {
  user: {
    name: string;
    email: string;
    avatar: string;
    initials: string;
  };
  teams?: {
    name: string;
    logo: React.ReactNode;
    plan: string;
  }[];
  navMain: NavItem[];
  navMainLabel?: string;
  navOrganization?: NavOrganization;
  navOrganizationFallbackLabel?: string;
  settingsHref?: string;
  billingHref?: string;
  navUserPlanInfo?: NavUserPlanInfo;
  navUserLabels?: NavUserLabels;
}

function DefaultTeamHeader() {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size="lg"
          className="cursor-default hover:bg-transparent active:bg-transparent"
        >
          <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary p-1.5 text-sidebar-primary-foreground text-xs font-bold">
            App
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function AppSidebar({
  user,
  teams,
  navMain,
  navMainLabel,
  navOrganization,
  navOrganizationFallbackLabel,
  settingsHref,
  billingHref,
  navUserPlanInfo,
  navUserLabels,
  ...props
}: AppSidebarProps) {
  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        {teams && teams.length > 0 ? (
          <TeamSwitcher teams={teams} />
        ) : (
          <DefaultTeamHeader />
        )}
      </SidebarHeader>
      <SidebarContent>
        {navMain.length > 0 && (
          <>
            <NavMain items={navMain} label={navMainLabel} />
            <SidebarSeparator />
          </>
        )}
        {navOrganization && (
          <NavMain
            label={navOrganization.name ?? navOrganizationFallbackLabel}
            accent
            items={navOrganization.items}
          />
        )}
      </SidebarContent>
      <SidebarFooter>
        <NavUser
          user={user}
          settingsHref={settingsHref}
          billingHref={billingHref}
          planInfo={navUserPlanInfo}
          labels={navUserLabels}
        />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
