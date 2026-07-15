// LEGACY: superseded by apps/backend/src/modules/billing — deleted in T16
import { getUserLocale } from '@legacy/factory/metadata/services/user-metadata-service';
import { PLANS, type PlanId, type PlanStatus } from '@legacy/factory/plans';
import {
  getOwnerUserIdForOrganization,
  getSubscriptionByUserId
} from '@legacy/factory/subscriptions/services/subscription-service';
import { db } from '@repo/db';
import { users } from '@repo/db/schemas';
import { eq } from 'drizzle-orm';

export type EmailLocale = 'en' | 'pt';

export interface BillingRecipient {
  email: string;
  name: string;
  locale: EmailLocale;
  planId: PlanId;
  planName: string;
  planStatus: PlanStatus;
  userId: string;
}

export async function getBillingRecipientForUser(
  userId: string
): Promise<BillingRecipient | null> {
  const [userRow] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!userRow) return null;

  const sub = await getSubscriptionByUserId(userId);

  const userLocale = await getUserLocale(userRow.id);
  const locale: EmailLocale = userLocale?.toLowerCase().startsWith('pt')
    ? 'pt'
    : 'en';

  const planId = (sub?.plan ?? 'trial') as PlanId;
  const planConfig = PLANS[planId];
  const planName = planId.charAt(0).toUpperCase() + planId.slice(1);

  return {
    email: userRow.email,
    name: userRow.name,
    locale,
    planId,
    planName: planConfig ? planName : 'Create My Next Idea',
    planStatus: (sub?.planStatus ?? 'active') as PlanStatus,
    userId: userRow.id
  };
}

/** @deprecated Use getBillingRecipientForUser */
export async function getBillingRecipientForOrg(
  orgId: string
): Promise<BillingRecipient | null> {
  const ownerId = await getOwnerUserIdForOrganization(orgId);
  if (!ownerId) return null;
  return getBillingRecipientForUser(ownerId);
}
