import 'server-only';

import type {
  AppAbility,
  AppAction,
  AppSubject,
  UserRole
} from '@repo/contracts/authorization';
import { defineAbilitiesFor } from '@repo/contracts/authorization';
import type { Currency, PlanId, PlanStatus } from '@repo/contracts/plans';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { env } from '@/env';

/**
 * RSC-side session guards — the web-app half of the legacy
 * `packages/plugins/auth/{auth-service,auth-guard}.ts`. The frontend-only
 * web-app can no longer read the DB, so `getSession` fetches the ENRICHED
 * session from the backend (`GET /api/session`, forwarding the incoming cookie)
 * and re-derives the CASL `ability` LOCALLY from the returned `role` (a live
 * ability does not survive JSON). The redirect logic (`requireSession` incl. the
 * `?r=` origin, `requireAbility`, `requireBillingActive`) is ported verbatim
 * from the legacy guard.
 */

/** Billing shape attached to the enriched session (mirrors the backend). */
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

interface EnrichedSessionUser {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: string | null;
  initials: string;
  [key: string]: unknown;
}

/** The raw JSON the backend `GET /api/session` returns (before local enrich). */
interface EnrichedSessionJSON {
  session: { id: string; activeOrganizationId?: string | null } & Record<
    string,
    unknown
  >;
  user: EnrichedSessionUser;
  organization: SessionOrganizationBilling | null;
  role: UserRole;
}

/** The session as consumed by RSCs — JSON dates revived + `ability` attached. */
export type EnrichedSession = EnrichedSessionJSON & { ability: AppAbility };

const BILLING_INACTIVE_STATUSES = ['past_due', 'canceled', 'unpaid'] as const;

/** Billing-state read exposed by the backend (`T13`). */
interface BillingState {
  plan: string | null;
  planStatus: string | null;
  trialEndsAt: string | null;
  isBillingInactive: boolean;
  isTrialExpired: boolean;
  active: boolean;
}

/** Forwards the incoming request cookie to server-to-server backend fetches. */
async function _cookieHeader(): Promise<string> {
  const h = await headers();
  return h.get('cookie') ?? '';
}

/** ISO-string → Date (JSON has no Date type). Null/undefined pass through. */
function _toDate(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  const date = new Date(value as string);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Revives the organization's date fields (serialized as ISO strings over JSON)
 * back to `Date` objects so downstream consumers (billing page, usage card)
 * keep working with the legacy `Date` shape unchanged.
 */
function _reviveOrganization(
  org: SessionOrganizationBilling | null
): SessionOrganizationBilling | null {
  if (!org) return null;
  return {
    ...org,
    trialEndsAt: _toDate(org.trialEndsAt),
    currentPeriodStart: _toDate(org.currentPeriodStart),
    currentPeriodEnd: _toDate(org.currentPeriodEnd),
    cancelAt: _toDate(org.cancelAt)
  };
}

/**
 * Enriched session for the current request. `cache()`-wrapped so multiple RSC
 * consumers in one render share a single backend round-trip. Returns null when
 * there is no session (or the backend is unreachable).
 */
export const getSession = cache(async (): Promise<EnrichedSession | null> => {
  const res = await fetch(`${env.NEXT_PUBLIC_API_URL}/api/session`, {
    headers: { cookie: await _cookieHeader() },
    cache: 'no-store'
  });

  if (!res.ok) return null;

  const session = (await res
    .json()
    .catch(() => null)) as EnrichedSessionJSON | null;
  if (!session) return null;

  const role = (session.role ?? session.user.role ?? 'user') as UserRole;
  return {
    ...session,
    organization: _reviveOrganization(session.organization),
    ability: defineAbilitiesFor(role)
  };
});

export async function requireSession(
  redirectPath?: string
): Promise<EnrichedSession | null> {
  const loginUrl = redirectPath
    ? `/auth/login?r=${encodeURIComponent(redirectPath)}`
    : '/auth/login';

  const session = await getSession();
  if (!session) {
    redirect(loginUrl);
  }
  return session;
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

export function isBillingInactive(
  planStatus: string | undefined | null
): boolean {
  return BILLING_INACTIVE_STATUSES.includes(
    planStatus as (typeof BILLING_INACTIVE_STATUSES)[number]
  );
}

export function isTrialExpired(
  plan: string | undefined | null,
  trialEndsAt: Date | null | undefined,
  now: Date = new Date()
): boolean {
  if (plan !== 'trial') return false;
  if (!trialEndsAt) return false;
  return trialEndsAt.getTime() < now.getTime();
}

/**
 * Fetches the backend billing-state (`GET /api/organizations/:id/billing-state`,
 * added in T13) and redirects to `/admin/billing` when the plan is inactive or
 * the trial has expired — a port of the legacy `requireBillingActive` rules.
 */
export async function requireBillingActive(currentPathname: string) {
  const session = await requireSession(currentPathname);
  const billingPath = '/admin/billing';
  if (currentPathname.startsWith(billingPath)) return;

  const orgId = session!.organization?.id;
  if (!orgId) return;

  const res = await fetch(
    `${env.NEXT_PUBLIC_API_URL}/api/organizations/${orgId}/billing-state`,
    { headers: { cookie: await _cookieHeader() }, cache: 'no-store' }
  );
  if (!res.ok) return;

  const state = (await res.json().catch(() => null)) as BillingState | null;
  if (!state) return;

  if (state.isBillingInactive) {
    redirect(billingPath);
  }
  if (state.isTrialExpired) {
    redirect(billingPath);
  }
}
