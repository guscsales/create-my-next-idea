import { UserRole } from '@repo/contracts/authorization';
import type { Currency, PlanId, PlanStatus } from '@repo/contracts/plans';
import type { auth } from '../auth/auth';
import type { SubscriptionService } from '../billing/subscription-service';
import type { OrganizationService } from '../organizations/organization-service';
import type { SessionRepository } from './session-repository';

/**
 * Billing-facing organization shape attached to the enriched session. A verbatim
 * port of the legacy `SessionOrganizationBilling` interface
 * (`packages/plugins/auth/auth-service.ts`) so web-app consumers of
 * `session.organization.*` keep working unchanged.
 */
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

/** The raw Better Auth session (or null) — the input to `bindSession`. */
export type RawSession = Awaited<ReturnType<typeof auth.api.getSession>>;

/**
 * Server-side session enrichment — the backend half of the legacy web-app
 * `bindSession` (`packages/plugins/auth/auth-service.ts`). It performs the DB
 * reads (active-org resolution, org existence, subscription lookup) AND the
 * stale-session-healing UPDATE that the frontend-only web-app can no longer do.
 *
 * DELIBERATE DIFFERENCE vs. the legacy `bindSession`: it returns `role` (a
 * plain string) instead of `ability`. A CASL `ability` is a live object with
 * methods and does NOT survive JSON serialization, so the web-app re-derives it
 * locally from `role` via `defineAbilitiesFor(role)`.
 *
 * Library-agnostic: no HTTP/Elysia concerns. Composes the existing
 * Organizations + Billing services (they own the reads) plus a tiny
 * `SessionRepository` (the one write).
 */
export class SessionService {
  constructor(
    private readonly organizations: OrganizationService,
    private readonly subscriptions: SubscriptionService,
    private readonly sessions: SessionRepository
  ) {}

  async bindSession(session: RawSession) {
    if (!session) {
      return null;
    }

    const userRole = ((session.user.role as string | null | undefined) ??
      UserRole.USER) as UserRole;
    const sessionShape = session.session as {
      id: string;
      activeOrganizationId?: string | null;
    };
    let activeOrgId = sessionShape.activeOrganizationId ?? null;

    // Heal stale sessions whose activeOrganizationId is null even though the
    // user has an active org or membership in the DB. Without this, sessions
    // created before the session.create.before backfill hook landed never
    // recover and downstream consumers (billing page guard, sidebar nav) see a
    // null org for every request. Ported verbatim from the legacy bindSession.
    if (!activeOrgId) {
      const resolved = await this._resolveActiveOrganizationForUser(
        session.user.id
      );
      if (resolved) {
        activeOrgId = resolved;
        await this.sessions.setActiveOrganizationId(sessionShape.id, resolved);
        sessionShape.activeOrganizationId = resolved;
      }
    }

    return {
      ...session,
      user: {
        ...session.user,
        initials: _getInitials(session.user.name)
      },
      organization: await this._resolveOrganizationBilling(
        session.user.id,
        activeOrgId ?? undefined
      ),
      role: userRole
    };
  }

  private async _resolveActiveOrganizationForUser(
    userId: string
  ): Promise<string | null> {
    const user = await this.organizations.findUserForSessionBackfill(userId);
    if (user?.activeOrganizationId) return user.activeOrganizationId;

    const membership = await this.organizations.findFirstMembership(userId);
    return membership?.organizationId ?? null;
  }

  private async _resolveOrganizationBilling(
    userId: string,
    activeOrgId: string | undefined
  ): Promise<SessionOrganizationBilling | null> {
    const workspaceId =
      activeOrgId ??
      (await this.subscriptions.resolveBillingOrgIdForUser(userId));
    if (!workspaceId) return null;

    const org = await this.organizations.getOrganizationById(workspaceId);
    if (!org) return null;

    const sub = await this.subscriptions.getSubscriptionByUserId(userId);
    if (!sub) {
      return {
        id: org.id,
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
      ? Math.max(0, _differenceInCalendarDays(trialEnd, new Date()))
      : null;

    return {
      id: org.id,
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
}

function _getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1]![0] : '';
  return (first + last).toUpperCase();
}

/**
 * Native re-implementation of date-fns `differenceInCalendarDays(later,
 * earlier)`: the number of whole calendar days between the two dates, comparing
 * local-midnight boundaries (time-of-day ignored). Matches the org/billing
 * modules' deliberate choice to avoid adding a `date-fns` runtime dep to the
 * backend for a single arithmetic helper.
 */
function _differenceInCalendarDays(later: Date, earlier: Date): number {
  const MS_PER_DAY = 86_400_000;
  const startOfDay = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOfDay(later) - startOfDay(earlier)) / MS_PER_DAY);
}
