// LEGACY: superseded by apps/backend/src/modules/organizations — deleted in T16.
// Kept in place (copied, not moved); the web-app auth config still imports
// `createTenantForUser` from here until the Eden client cutover (T15).
import { getTrialEndDate } from '@legacy/factory/plans';
import { db, schema } from '@repo/db';
import { subscriptions } from '@repo/db/schemas';
import { eq } from 'drizzle-orm';
import { upsertMetadata } from '../../metadata/services/metadata-service';
import { generateApiKey, normalizeString, randomId } from '../../utils';

async function _resolveExistingTenantForUser(
  userId: string
): Promise<CreateTenantForUserResult | null> {
  const [sub] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .limit(1);
  if (!sub) return null;

  const [memberRow] = await db
    .select({ organizationId: schema.members.organizationId })
    .from(schema.members)
    .where(eq(schema.members.userId, userId))
    .limit(1);
  if (!memberRow) return null;

  const [orgRow] = await db
    .select({
      id: schema.organizations.id,
      slug: schema.organizations.slug
    })
    .from(schema.organizations)
    .where(eq(schema.organizations.id, memberRow.organizationId))
    .limit(1);
  if (!orgRow) return null;

  await db
    .update(schema.users)
    .set({ activeOrganizationId: orgRow.id, updatedAt: new Date() })
    .where(eq(schema.users.id, userId));

  const billingCurrency =
    sub.billingCurrency === 'brl' ? ('brl' as const) : ('usd' as const);
  const trialEndsAt = sub.trialEndsAt ?? getTrialEndDate();

  return {
    orgId: orgRow.id,
    slug: orgRow.slug,
    billingCurrency,
    trialEndsAt
  };
}

export interface CreateTenantForUserParams {
  userId: string;
  name: string;
  email: string;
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

/** Creates org + owner membership + user-scoped subscription trial row. Safe to call from both `user.create.after` and `session.create.before`: second call is a no-op when a subscription already exists for the user. */
export async function createTenantForUser(
  params: CreateTenantForUserParams
): Promise<CreateTenantForUserResult> {
  const existing = await _resolveExistingTenantForUser(params.userId);
  if (existing) {
    return existing;
  }

  const billingCurrency = 'usd' as const;
  const trialEndsAt = getTrialEndDate();

  const orgName =
    params.organizationName?.trim() ||
    params.name?.trim() ||
    params.email.split('@')[0] ||
    'workspace';
  const slugBase = normalizeString(orgName) || 'workspace';
  const slug = `${slugBase}-${randomId(6)}`;

  const orgId = crypto.randomUUID();
  const memberId = crypto.randomUUID();
  const subscriptionRowId = crypto.randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(schema.organizations).values({
      id: orgId,
      name: orgName,
      slug,
      apiKey: generateApiKey()
    });

    await tx.insert(schema.members).values({
      id: memberId,
      organizationId: orgId,
      userId: params.userId,
      role: 'owner'
    });

    await tx.insert(subscriptions).values({
      id: subscriptionRowId,
      userId: params.userId,
      plan: 'trial',
      planStatus: 'active',
      trialEndsAt,
      billingCurrency,
      updatedAt: new Date()
    });

    await tx
      .update(schema.users)
      .set({ activeOrganizationId: orgId, updatedAt: new Date() })
      .where(eq(schema.users.id, params.userId));
  });

  await upsertMetadata(orgId, 'organization', {});

  return { orgId, slug, billingCurrency, trialEndsAt };
}
