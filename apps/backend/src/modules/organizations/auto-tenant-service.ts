import { TRIAL_DURATION_DAYS } from '@repo/contracts/plans';
import { generateApiKey, normalizeString, randomId } from './naming';
import type { OrganizationRepository } from './organization-repository';

export interface CreateTenantForUserParams {
  userId: string;
  name: string;
  email: string;
  /**
   * Reserved from the legacy signature — the tenant-creation hooks pass the
   * request's `accept-language`. Currently unused (the reset codebase does not
   * derive content languages), kept so the hook wiring stays 1:1.
   */
  acceptLanguage?: string | null;
  organizationName?: string | null;
  signupLocale?: 'en' | 'pt' | null;
}

export interface CreateTenantForUserResult {
  orgId: string;
  slug: string;
  billingCurrency: 'usd' | 'brl';
  trialEndsAt: Date;
}

/**
 * Trial-end computation ported from `@repo/contracts` plans + date-fns `addDays`.
 * Native `setDate` arithmetic mirrors `addDays` exactly, avoiding a date-fns
 * dependency in the backend.
 */
function _getTrialEndDate(from: Date = new Date()): Date {
  const date = new Date(from);
  date.setDate(date.getDate() + TRIAL_DURATION_DAYS);
  return date;
}

/**
 * Creates a full tenant (org + owner membership + trial subscription) for a new
 * user and points their `activeOrganizationId` at it. Ported from the legacy
 * `createTenantForUser`. Safe to call from BOTH `user.create.after` and
 * `session.create.before`: the second call is a no-op when a subscription
 * already exists (idempotent via `resolveExistingTenantForUser`).
 *
 * Sibling service to `OrganizationService` (shares the same repository) — the
 * Better Auth `databaseHooks` consume this via `getAutoTenantService()`.
 */
export class AutoTenantService {
  constructor(private readonly repo: OrganizationRepository) {}

  async createTenantForUser(
    params: CreateTenantForUserParams
  ): Promise<CreateTenantForUserResult> {
    const existing = await this.repo.resolveExistingTenantForUser(
      params.userId
    );
    if (existing) {
      return {
        orgId: existing.orgId,
        slug: existing.slug,
        billingCurrency: existing.billingCurrency,
        trialEndsAt: existing.trialEndsAt ?? _getTrialEndDate()
      };
    }

    const billingCurrency = 'usd' as const;
    const trialEndsAt = _getTrialEndDate();

    const orgName =
      params.organizationName?.trim() ||
      params.name?.trim() ||
      params.email.split('@')[0] ||
      'workspace';
    const slugBase = normalizeString(orgName) || 'workspace';
    const slug = `${slugBase}-${randomId(6)}`;

    const orgId = crypto.randomUUID();

    await this.repo.createTenantTx({
      orgId,
      orgName,
      slug,
      apiKey: generateApiKey(),
      memberId: crypto.randomUUID(),
      subscriptionRowId: crypto.randomUUID(),
      userId: params.userId,
      plan: 'trial',
      planStatus: 'active',
      trialEndsAt,
      billingCurrency
    });

    // Initialize the organization's metadata bag (no-op for an empty entry set,
    // preserved from the legacy `createTenantForUser`).
    await this.repo.upsertMetadata(orgId, 'organization', {});

    return { orgId, slug, billingCurrency, trialEndsAt };
  }
}
