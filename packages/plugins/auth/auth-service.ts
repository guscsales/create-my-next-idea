import { differenceInCalendarDays } from 'date-fns';
import { eq } from 'drizzle-orm';
import { headers } from 'next/headers';
import type { Currency, PlanId, PlanStatus } from '@/packages/factory/plans';
import {
  getSubscriptionByUserId,
  resolveBillingOrgIdForUser
} from '@/packages/factory/subscriptions/services/subscription-service';
import { auth } from '@/packages/plugins/auth/auth';
import type { UserRole } from '@/packages/plugins/authorization';
import { defineAbilitiesFor } from '@/packages/plugins/authorization';
import { db } from '@/packages/plugins/database/primary/client';
import { members } from '@/packages/plugins/database/primary/schemas/members';
import { organizations } from '@/packages/plugins/database/primary/schemas/organizations';
import { sessions } from '@/packages/plugins/database/primary/schemas/sessions';
import { users } from '@/packages/plugins/database/primary/schemas/users';

export interface SessionOrganizationBilling {
  id: string;
  plan: PlanId;
  planStatus: PlanStatus;
  trialEndsAt: Date | null;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  stripeSubscriptionId: string | null;
  billingCurrency: Currency;
  daysLeftOnTrial: number | null;
  cancelAtPeriodEnd: boolean;
  cancelAt: Date | null;
}

export async function bindSession(
  session: Awaited<ReturnType<typeof auth.api.getSession>>
) {
  if (!session) {
    return null;
  }

  const userRole = (session.user.role ?? 'user') as UserRole;
  const sessionShape = session.session as {
    id: string;
    activeOrganizationId?: string | null;
  };
  let activeOrgId = sessionShape.activeOrganizationId ?? null;

  // Heal stale sessions whose activeOrganizationId is null even though the
  // user has an active org or membership in the DB. Without this, sessions
  // created before the session.create.before backfill hook landed never
  // recover and downstream consumers (billing page guard, sidebar nav) see
  // a null org for every request.
  if (!activeOrgId) {
    const resolved = await _resolveActiveOrganizationForUser(session.user.id);
    if (resolved) {
      activeOrgId = resolved;
      await db
        .update(sessions)
        .set({ activeOrganizationId: resolved })
        .where(eq(sessions.id, sessionShape.id));
      sessionShape.activeOrganizationId = resolved;
    }
  }

  return {
    ...session,
    user: {
      ...session.user,
      initials: _getInitials(session.user.name)
    },
    organization: await _resolveOrganizationBilling(
      session.user.id,
      activeOrgId ?? undefined
    ),
    ability: defineAbilitiesFor(userRole)
  };
}

async function _resolveActiveOrganizationForUser(
  userId: string
): Promise<string | null> {
  const [user] = await db
    .select({ activeOrganizationId: users.activeOrganizationId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (user?.activeOrganizationId) return user.activeOrganizationId;

  const [membership] = await db
    .select({ organizationId: members.organizationId })
    .from(members)
    .where(eq(members.userId, userId))
    .limit(1);
  return membership?.organizationId ?? null;
}

export async function getSession() {
  const session = await auth.api.getSession({
    headers: await headers()
  });

  if (!session) {
    return null;
  }

  return bindSession(session);
}

async function _resolveOrganizationBilling(
  userId: string,
  activeOrgId: string | undefined
): Promise<SessionOrganizationBilling | null> {
  const workspaceId = activeOrgId ?? (await resolveBillingOrgIdForUser(userId));
  if (!workspaceId) return null;

  const [row] = await db
    .select({ id: organizations.id })
    .from(organizations)
    .where(eq(organizations.id, workspaceId))
    .limit(1);

  if (!row) return null;

  const sub = await getSubscriptionByUserId(userId);
  if (!sub) {
    return {
      id: row.id,
      plan: 'trial',
      planStatus: 'active',
      trialEndsAt: null,
      currentPeriodStart: null,
      currentPeriodEnd: null,
      stripeSubscriptionId: null,
      billingCurrency: 'usd',
      daysLeftOnTrial: null,
      cancelAtPeriodEnd: false,
      cancelAt: null
    };
  }

  const trialEnd = sub.trialEndsAt;
  const daysLeftOnTrial = trialEnd
    ? Math.max(0, differenceInCalendarDays(trialEnd, new Date()))
    : null;

  return {
    id: row.id,
    plan: sub.plan as PlanId,
    planStatus: sub.planStatus as PlanStatus,
    trialEndsAt: sub.trialEndsAt,
    currentPeriodStart: sub.currentPeriodStart,
    currentPeriodEnd: sub.currentPeriodEnd,
    stripeSubscriptionId: sub.stripeSubscriptionId,
    billingCurrency: sub.billingCurrency as Currency,
    daysLeftOnTrial,
    cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
    cancelAt: sub.cancelAt
  };
}

function _getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1]![0] : '';
  return (first + last).toUpperCase();
}
