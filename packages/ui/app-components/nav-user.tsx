'use client';

import {
  ChevronsUpDownIcon,
  CreditCardIcon,
  LogOutIcon,
  SettingsIcon
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { authClient } from '@/packages/plugins/auth/auth-client';
import {
  Avatar,
  AvatarFallback,
  AvatarImage
} from '@/packages/ui/core-components/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/packages/ui/core-components/dropdown-menu';
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar
} from '@/packages/ui/core-components/sidebar';

export type NavUserPlanStatus = 'active' | 'past_due' | 'canceled' | 'unpaid';

export interface NavUserPlanInfo {
  planLabel: string;
  planStatus: NavUserPlanStatus;
  isTrial: boolean;
  daysLeftOnTrial: number | null;
}

export interface NavUserLabels {
  settings: string;
  subscription: string;
  logOut: string;
  planEyebrow: string;
  capletTrial: string;
  capletPastDue: string;
  capletCanceled: string;
  capletUnpaid: string;
  pillActive: string;
  pillPastDue: string;
  pillCanceled: string;
  pillUnpaid: string;
}

const DEFAULT_LABELS: NavUserLabels = {
  settings: 'Settings',
  subscription: 'Subscription',
  logOut: 'Log out',
  planEyebrow: 'Plan',
  capletTrial: 'Trial',
  capletPastDue: 'Past due',
  capletCanceled: 'Canceled',
  capletUnpaid: 'Unpaid',
  pillActive: 'Active',
  pillPastDue: 'Past due',
  pillCanceled: 'Canceled',
  pillUnpaid: 'Unpaid'
};

export function NavUser({
  user,
  settingsHref,
  billingHref,
  planInfo,
  labels = DEFAULT_LABELS
}: {
  user: {
    name: string;
    email: string;
    avatar: string;
    initials: string;
  };
  settingsHref?: string;
  billingHref?: string;
  planInfo?: NavUserPlanInfo;
  labels?: NavUserLabels;
}) {
  const { isMobile } = useSidebar();
  const router = useRouter();
  const pathname = usePathname();

  async function handleLogout() {
    await authClient.signOut();
    router.push('/auth/login');
    router.refresh();
  }

  const isSettingsActive = !!settingsHref && pathname === settingsHref;
  const isBillingActive = !!billingHref && pathname === billingHref;
  const activeClass = 'bg-sidebar-accent text-sidebar-accent-foreground';

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar size="sm">
                <AvatarImage src={user.avatar} alt={user.name} />
                <AvatarFallback>{user.initials}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-medium">{user.name}</span>
                  {planInfo && (
                    <SidebarPlanCaplet planInfo={planInfo} labels={labels} />
                  )}
                </div>
                <span className="truncate text-xs">{user.email}</span>
              </div>
              <ChevronsUpDownIcon className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 space-y-0.5 rounded-lg"
            side={isMobile ? 'bottom' : 'right'}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal ">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar size="sm">
                  <AvatarImage src={user.avatar} alt={user.name} />
                  <AvatarFallback>{user.initials}</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-medium text-text">
                    {user.name}
                  </span>
                  <span className="truncate text-xs">{user.email}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            {planInfo && <PlanReadout planInfo={planInfo} labels={labels} />}
            <DropdownMenuSeparator />
            {billingHref && (
              <DropdownMenuItem
                asChild
                className={isBillingActive ? activeClass : undefined}
              >
                <Link href={billingHref}>
                  <CreditCardIcon />
                  {labels.subscription}
                </Link>
              </DropdownMenuItem>
            )}
            {settingsHref && (
              <DropdownMenuItem
                asChild
                className={isSettingsActive ? activeClass : undefined}
              >
                <Link href={settingsHref}>
                  <SettingsIcon />
                  {labels.settings}
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout}>
              <LogOutIcon />
              {labels.logOut}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function SidebarPlanCaplet({
  planInfo,
  labels
}: {
  planInfo: NavUserPlanInfo;
  labels: NavUserLabels;
}) {
  const status = planInfo.planStatus;

  if (planInfo.isTrial) {
    return null;
  }
  if (status === 'past_due') {
    return (
      <span className="inline-flex items-center rounded-sm bg-[#B854501F] px-1.5 py-0.5">
        <span className="font-semibold text-[9px] uppercase tracking-widest text-[#8A3A37]">
          {labels.capletPastDue}
        </span>
      </span>
    );
  }
  if (status === 'canceled') {
    return (
      <span className="inline-flex items-center rounded-sm bg-[#B854501F] px-1.5 py-0.5">
        <span className="font-semibold text-[9px] uppercase tracking-widest text-[#8A3A37]">
          {labels.capletCanceled}
        </span>
      </span>
    );
  }
  if (status === 'unpaid') {
    return (
      <span className="inline-flex items-center rounded-sm bg-[#B854501F] px-1.5 py-0.5">
        <span className="font-semibold text-[9px] uppercase tracking-widest text-[#8A3A37]">
          {labels.capletUnpaid}
        </span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-sm bg-[#2323230F] px-1.5 py-0.5">
      <span className="font-semibold text-[9px] uppercase tracking-widest text-[#232323B3]">
        {planInfo.planLabel}
      </span>
    </span>
  );
}

function PlanReadout({
  planInfo,
  labels
}: {
  planInfo: NavUserPlanInfo;
  labels: NavUserLabels;
}) {
  const status = planInfo.planStatus;
  let containerClass =
    'mx-0.5 mb-1 flex items-center justify-between gap-2 rounded-lg p-2.5 ';
  if (planInfo.isTrial) {
    containerClass += 'bg-[#D4A85314] shadow-[0_0_0_1px_#D4A8532E_inset]';
  } else if (
    status === 'past_due' ||
    status === 'unpaid' ||
    status === 'canceled'
  ) {
    containerClass += 'bg-[#B854500F] shadow-[0_0_0_1px_#B8545033_inset]';
  } else {
    containerClass += 'bg-[#2323230A] shadow-[0_0_0_1px_#23232314_inset]';
  }

  return (
    <div className={containerClass}>
      <div className="flex flex-col gap-0.5">
        <span className="font-medium text-[9px] uppercase tracking-[0.16em] text-[#23232380]">
          {labels.planEyebrow}
        </span>
        <span className="font-semibold text-[13px] leading-4 text-[#232323]">
          {planInfo.planLabel}
        </span>
      </div>
      <PlanReadoutPill planInfo={planInfo} labels={labels} />
    </div>
  );
}

function PlanReadoutPill({
  planInfo,
  labels
}: {
  planInfo: NavUserPlanInfo;
  labels: NavUserLabels;
}) {
  const status = planInfo.planStatus;
  if (planInfo.isTrial) {
    return (
      <span className="flex items-center rounded-full bg-[#D4A853] px-2 py-1">
        <span className="font-semibold text-[10px] uppercase tracking-widest text-[#232323]">
          {labels.capletTrial}
        </span>
      </span>
    );
  }
  if (status === 'past_due') {
    return (
      <span className="flex items-center rounded-full bg-[#B85450] px-2 py-1">
        <span className="font-semibold text-[10px] uppercase tracking-widest text-white">
          {labels.pillPastDue}
        </span>
      </span>
    );
  }
  if (status === 'canceled') {
    return (
      <span className="flex items-center rounded-full bg-[#B85450] px-2 py-1">
        <span className="font-semibold text-[10px] uppercase tracking-widest text-white">
          {labels.pillCanceled}
        </span>
      </span>
    );
  }
  if (status === 'unpaid') {
    return (
      <span className="flex items-center rounded-full bg-[#B85450] px-2 py-1">
        <span className="font-semibold text-[10px] uppercase tracking-widest text-white">
          {labels.pillUnpaid}
        </span>
      </span>
    );
  }
  return (
    <span className="flex items-center rounded-full bg-[#3A8E5C1A] px-2.5 py-1">
      <span className="font-semibold text-[10px] uppercase tracking-widest text-[#2A6A45]">
        {labels.pillActive}
      </span>
    </span>
  );
}
