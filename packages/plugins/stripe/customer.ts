import { eq } from 'drizzle-orm';
import type Stripe from 'stripe';
import {
  getOwnerUserIdForOrganization,
  getSubscriptionByUserId,
  resolveBillingOrgIdForUser
} from '@/packages/factory/subscriptions/services/subscription-service';
import { db } from '@/packages/plugins/database/primary/client';
import { organizations } from '@/packages/plugins/database/primary/schemas/organizations';
import { subscriptions } from '@/packages/plugins/database/primary/schemas/subscriptions';
import { users } from '@/packages/plugins/database/primary/schemas/users';
import { createLoggerClient } from '@/packages/plugins/logger/logger';
import { getStripeClient } from './client';

const logger = createLoggerClient('stripe.customer');

export interface GetOrCreateStripeCustomerParams {
  userId: string;
}

export async function getOrCreateStripeCustomer(
  params: GetOrCreateStripeCustomerParams
): Promise<{ customerId: string }> {
  const existing = await getSubscriptionByUserId(params.userId);
  if (existing?.stripeCustomerId) {
    return { customerId: existing.stripeCustomerId };
  }

  const workspaceOrgId = await resolveBillingOrgIdForUser(params.userId);
  let stripeCustomerName: string | undefined;
  if (workspaceOrgId) {
    const [org] = await db
      .select({ name: organizations.name })
      .from(organizations)
      .where(eq(organizations.id, workspaceOrgId))
      .limit(1);
    stripeCustomerName = org?.name ?? undefined;
  }

  const [userRow] = await db
    .select({ name: users.name, email: users.email })
    .from(users)
    .where(eq(users.id, params.userId))
    .limit(1);

  const stripe = getStripeClient();
  const customer = await stripe.customers.create({
    name: stripeCustomerName ?? userRow?.name ?? undefined,
    email: userRow?.email ?? undefined,
    metadata: { userId: params.userId }
  });
  const now = new Date();
  if (existing) {
    await db
      .update(subscriptions)
      .set({
        stripeCustomerId: customer.id,
        updatedAt: now
      })
      .where(eq(subscriptions.userId, params.userId));
  } else {
    await db.insert(subscriptions).values({
      id: crypto.randomUUID(),
      userId: params.userId,
      plan: 'trial',
      planStatus: 'active',
      stripeCustomerId: customer.id,
      billingCurrency: 'usd',
      updatedAt: now
    });
  }

  logger.info('Created Stripe customer for user', {
    userId: params.userId,
    customerId: customer.id
  });

  return { customerId: customer.id };
}

interface UserBillingIds {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
}

async function _getUserBillingIds(
  userId: string
): Promise<UserBillingIds | null> {
  const sub = await getSubscriptionByUserId(userId);
  if (sub?.stripeCustomerId || sub?.stripeSubscriptionId) {
    return {
      stripeCustomerId: sub.stripeCustomerId,
      stripeSubscriptionId: sub.stripeSubscriptionId
    };
  }
  return null;
}

export async function getSubscriptionIdForUser(
  userId: string
): Promise<string | null> {
  const ids = await _getUserBillingIds(userId);
  return ids?.stripeSubscriptionId ?? null;
}

/** Resolves the owner's subscription id for an organization workspace. */
export async function getSubscriptionIdForOrg(
  orgId: string
): Promise<string | null> {
  const ownerUserId = await getOwnerUserIdForOrganization(orgId);
  if (!ownerUserId) return null;
  return getSubscriptionIdForUser(ownerUserId);
}

export interface DefaultPaymentMethod {
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

function _toPaymentMethod(
  pm: Stripe.PaymentMethod | string | null | undefined
): DefaultPaymentMethod | null {
  if (!pm || typeof pm === 'string') return null;
  const card = pm.card;
  if (!card) return null;
  return {
    brand: card.brand,
    last4: card.last4,
    expMonth: card.exp_month,
    expYear: card.exp_year
  };
}

export async function getDefaultPaymentMethod(
  userId: string
): Promise<DefaultPaymentMethod | null> {
  const ids = await _getUserBillingIds(userId);
  if (!ids?.stripeCustomerId) return null;

  const stripe = getStripeClient();
  try {
    const customer = await stripe.customers.retrieve(ids.stripeCustomerId, {
      expand: ['invoice_settings.default_payment_method']
    });

    if (customer.deleted) return null;

    const fromInvoiceSettings = _toPaymentMethod(
      customer.invoice_settings?.default_payment_method
    );
    if (fromInvoiceSettings) return fromInvoiceSettings;

    const list = await stripe.paymentMethods.list({
      customer: ids.stripeCustomerId,
      type: 'card',
      limit: 1
    });
    return _toPaymentMethod(list.data[0]);
  } catch (error) {
    logger.warn('Failed to fetch default payment method', { userId, error });
    return null;
  }
}

export interface LatestFailedInvoice {
  failedAt: Date;
  declineReason: string;
}

export async function getLatestFailedInvoice(
  userId: string
): Promise<LatestFailedInvoice | null> {
  const ids = await _getUserBillingIds(userId);
  if (!ids?.stripeSubscriptionId) return null;

  const stripe = getStripeClient();
  try {
    const list = await stripe.invoices.list({
      subscription: ids.stripeSubscriptionId,
      limit: 5,
      expand: ['data.last_finalization_error']
    });

    const failed = list.data.find(
      (inv) => inv.attempt_count > 0 && inv.status === 'open'
    );
    if (!failed) return null;

    const failedAt = new Date(
      (failed.status_transitions?.finalized_at ?? failed.created) * 1000
    );
    const declineReason =
      failed.last_finalization_error?.message ??
      failed.last_finalization_error?.decline_code ??
      'Card declined';

    return { failedAt, declineReason };
  } catch (error) {
    logger.warn('Failed to fetch latest failed invoice', { userId, error });
    return null;
  }
}
