import { and, asc, eq } from 'drizzle-orm';

import { db } from '@/packages/plugins/database/primary/client';
import { members } from '@/packages/plugins/database/primary/schemas/members';
import {
  type SubscriptionRow,
  subscriptions
} from '@/packages/plugins/database/primary/schemas/subscriptions';
import { users } from '@/packages/plugins/database/primary/schemas/users';

export async function getSubscriptionByUserId(
  userId: string
): Promise<SubscriptionRow | null> {
  const [row] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .limit(1);
  return row ?? null;
}

/**
 * Resolves the owner's subscription for an organization (member.role = 'owner').
 * Future: if `subscription.organization_id` is added for agency billing, this
 * helper can branch without breaking callers.
 */
export async function getSubscriptionByOrganizationId(
  orgId: string
): Promise<SubscriptionRow | null> {
  const [owner] = await db
    .select({ userId: members.userId })
    .from(members)
    .where(and(eq(members.organizationId, orgId), eq(members.role, 'owner')))
    .limit(1);

  if (!owner) {
    return null;
  }

  return getSubscriptionByUserId(owner.userId);
}

export async function getSubscriptionByStripeCustomerId(
  customerId: string
): Promise<SubscriptionRow | null> {
  const [row] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.stripeCustomerId, customerId))
    .limit(1);
  return row ?? null;
}

export async function resolveBillingOrgIdForUser(
  userId: string
): Promise<string | null> {
  const [user] = await db
    .select({ activeOrganizationId: users.activeOrganizationId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (user?.activeOrganizationId) {
    const [membership] = await db
      .select({ id: members.id })
      .from(members)
      .where(
        and(
          eq(members.userId, userId),
          eq(members.organizationId, user.activeOrganizationId)
        )
      )
      .limit(1);
    if (membership) {
      return user.activeOrganizationId;
    }
  }

  const [first] = await db
    .select({ organizationId: members.organizationId })
    .from(members)
    .where(eq(members.userId, userId))
    .orderBy(asc(members.createdAt))
    .limit(1);
  return first?.organizationId ?? null;
}

export async function getOwnerUserIdForOrganization(
  orgId: string
): Promise<string | null> {
  const [owner] = await db
    .select({ userId: members.userId })
    .from(members)
    .where(and(eq(members.organizationId, orgId), eq(members.role, 'owner')))
    .limit(1);
  return owner?.userId ?? null;
}
