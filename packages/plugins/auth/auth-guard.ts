import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getSubscriptionByUserId } from '@/packages/factory/subscriptions/services/subscription-service';
import { auth } from '@/packages/plugins/auth/auth';
import { bindSession } from '@/packages/plugins/auth/auth-service';
import type {
  AppAction,
  AppSubject,
  UserRole
} from '@/packages/plugins/authorization';
import { defineAbilitiesFor } from '@/packages/plugins/authorization';

const BILLING_INACTIVE_STATUSES = ['past_due', 'canceled', 'unpaid'] as const;

export async function requireSession(redirectPath?: string) {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  const loginUrl = redirectPath
    ? `/auth/login?r=${encodeURIComponent(redirectPath)}`
    : '/auth/login';

  if (!session) {
    redirect(loginUrl);
  }

  const bound = await bindSession(session);
  if (!bound) {
    redirect(loginUrl);
  }
  return bound;
}

export async function requireAbility(
  action: AppAction,
  subject: AppSubject,
  redirectPath?: string
) {
  const session = await requireSession(redirectPath);
  const userRole = (session!.user.role ?? 'user') as UserRole;
  const ability = defineAbilitiesFor(userRole);

  if (!ability.can(action, subject)) {
    redirect('/admin');
  }

  return { ...session!, ability };
}

export function isBillingInactive(planStatus: string | undefined): boolean {
  return BILLING_INACTIVE_STATUSES.includes(
    planStatus as (typeof BILLING_INACTIVE_STATUSES)[number]
  );
}

export function isTrialExpired(
  plan: string | undefined,
  trialEndsAt: Date | null | undefined,
  now: Date = new Date()
): boolean {
  if (plan !== 'trial') return false;
  if (!trialEndsAt) return false;
  return trialEndsAt.getTime() < now.getTime();
}

export async function requireBillingActive(currentPathname: string) {
  const session = await requireSession(currentPathname);
  const billingPath = '/admin/billing';
  if (currentPathname.startsWith(billingPath)) return;

  const sub = await getSubscriptionByUserId(session.user.id);
  const planStatus = sub?.planStatus ?? session.organization?.planStatus;
  const plan = sub?.plan ?? session.organization?.plan;
  const trialEndsAt = sub?.trialEndsAt ?? session.organization?.trialEndsAt;

  if (planStatus && isBillingInactive(planStatus)) {
    redirect(billingPath);
  }
  if (plan && isTrialExpired(plan, trialEndsAt)) {
    redirect(billingPath);
  }
}
