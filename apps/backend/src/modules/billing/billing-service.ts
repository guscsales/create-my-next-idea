import type { PlanId, PlanStatus } from '@repo/contracts/plans';
import { createLoggerClient } from '@repo/logger';
import type { AnyTask } from '@trigger.dev/sdk';
import type Stripe from 'stripe';
import { triggerTask } from '../../lib/trigger';
import { resolvePlanIdFromPriceId as _resolvePlanIdFromPriceId } from './plans/stripe-prices';
import type { StripeEventRepository } from './stripe-event-repository';
import type { SubscriptionRepository } from './subscription-repository';

const logger = createLoggerClient('billing-state');

const BILLING_INACTIVE_STATUSES = ['past_due', 'canceled', 'unpaid'] as const;

/**
 * Billing email kinds — a local copy of the `stripe-send-billing-email` task's
 * payload contract. The backend dispatches this task by STRING id (see
 * `triggerTask`); it must NOT import the task definition from `packages/trigger`
 * (Task 14 relocates it). Keeping the type local removes any build dependency on
 * the task package.
 */
export type BillingEmailKind =
  | 'active'
  | 'past_due'
  | 'canceled'
  | 'cancel_scheduled'
  | 'failed_auth'
  | 'trial_d3'
  | 'trial_d1'
  | 'trial_ended';

export interface StripeSendBillingEmailPayload {
  userId: string;
  kind: BillingEmailKind;
  cancelAt?: string;
}

export interface SubscriptionSyncResult {
  userId: string;
  previousPlanStatus: PlanStatus;
  nextPlanStatus: PlanStatus;
  previousCancelAtPeriodEnd: boolean;
  nextCancelAtPeriodEnd: boolean;
}

export interface BillingState {
  plan: string | null;
  planStatus: string | null;
  trialEndsAt: Date | null;
  isBillingInactive: boolean;
  isTrialExpired: boolean;
  active: boolean;
}

interface DispatchOptions {
  eventId?: string;
  subscription?: Stripe.Subscription;
}

export function mapStripeStatus(
  status: Stripe.Subscription.Status
): PlanStatus {
  switch (status) {
    case 'trialing':
    case 'active':
      return 'active';
    case 'past_due':
      return 'past_due';
    case 'unpaid':
      return 'past_due';
    case 'canceled':
      return 'canceled';
    case 'incomplete':
    case 'incomplete_expired':
    case 'paused':
      return 'past_due';
  }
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

function _userIdFromStripeSubscriptionMetadata(
  subscription: Stripe.Subscription
): string | null {
  const meta = subscription.metadata;
  const raw = meta?.userId ?? meta?.user_id;
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

function _orgIdFromStripeSubscriptionMetadata(
  subscription: Stripe.Subscription
): string | null {
  const meta = subscription.metadata;
  const raw = meta?.organizationId ?? meta?.organization_id;
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

function _billingCurrencyFromStripe(
  currency: string | undefined
): 'usd' | 'brl' {
  return currency?.toLowerCase() === 'brl' ? 'brl' : 'usd';
}

/**
 * Billing orchestration — a class refactor of the free functions in
 * `packages/factory/billing/services/{billing-state-service,billing-email-dispatcher}.ts`
 * plus the `processStripeEvent` switch from the legacy webhook route. All Drizzle
 * lives in the injected repositories; the only side effects are the Stripe-side
 * reads already resolved by the caller and fire-and-forget Trigger dispatches.
 */
export class BillingService {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly events: StripeEventRepository
  ) {}

  resolvePlanIdFromPriceId(priceId: string): PlanId | null {
    return _resolvePlanIdFromPriceId(priceId);
  }

  wasEventProcessed(eventId: string): Promise<boolean> {
    return this.events.exists(eventId);
  }

  recordProcessedStripeEvent(eventId: string, type: string): Promise<void> {
    return this.events.record(eventId, type);
  }

  async findUserIdByStripeCustomer(customerId: string): Promise<string | null> {
    const subRow = await this.subscriptions.findByStripeCustomerId(customerId);
    return subRow?.userId ?? null;
  }

  private async _resolveTargetUserId(
    subscription: Stripe.Subscription,
    subByCustomer: Awaited<
      ReturnType<SubscriptionRepository['findByStripeCustomerId']>
    >
  ): Promise<string | null> {
    if (subByCustomer) {
      return subByCustomer.userId;
    }

    const fromMeta = _userIdFromStripeSubscriptionMetadata(subscription);
    if (fromMeta) {
      return fromMeta;
    }

    const orgFromMeta = _orgIdFromStripeSubscriptionMetadata(subscription);
    if (orgFromMeta) {
      return this.subscriptions.findOwnerUserId(orgFromMeta);
    }

    return null;
  }

  async syncSubscriptionToOrg(
    subscription: Stripe.Subscription
  ): Promise<SubscriptionSyncResult | null> {
    const customerId =
      typeof subscription.customer === 'string'
        ? subscription.customer
        : subscription.customer.id;

    const subByCustomer =
      await this.subscriptions.findByStripeCustomerId(customerId);

    const targetUserId = await this._resolveTargetUserId(
      subscription,
      subByCustomer
    );

    if (!targetUserId) {
      logger.warn('Could not resolve user for Stripe subscription', {
        customerId,
        subscriptionId: subscription.id
      });
      return null;
    }

    const subRow =
      subByCustomer ?? (await this.subscriptions.findByUserId(targetUserId));

    const priceId = subscription.items.data[0]?.price?.id ?? null;
    const planId = priceId ? this.resolvePlanIdFromPriceId(priceId) : null;
    const nextStatus = mapStripeStatus(subscription.status);
    const nextCancelAtPeriodEnd = Boolean(subscription.cancel_at_period_end);

    const trialEndsAt =
      nextStatus === 'active'
        ? null
        : subscription.trial_end
          ? new Date(subscription.trial_end * 1000)
          : null;

    const periodStart = (subscription as { current_period_start?: number })
      .current_period_start;
    const periodEnd = (subscription as { current_period_end?: number })
      .current_period_end;

    const currentPeriodStart =
      typeof periodStart === 'number' ? new Date(periodStart * 1000) : null;
    const currentPeriodEnd =
      typeof periodEnd === 'number' ? new Date(periodEnd * 1000) : null;

    const stripeCurrency = (subscription as { currency?: string }).currency;
    const billingCurrency = _billingCurrencyFromStripe(stripeCurrency);

    const subPatch = {
      planStatus: nextStatus,
      stripeSubscriptionId: subscription.id,
      stripeCustomerId: customerId,
      trialEndsAt,
      currentPeriodStart,
      currentPeriodEnd,
      billingCurrency,
      cancelAtPeriodEnd: nextCancelAtPeriodEnd,
      cancelAt: subscription.cancel_at
        ? new Date(subscription.cancel_at * 1000)
        : null,
      updatedAt: new Date(),
      ...(planId ? { plan: planId } : {})
    };

    if (subRow) {
      await this.subscriptions.updateByUserId(targetUserId, subPatch);
    } else {
      await this.subscriptions.insert({
        id: crypto.randomUUID(),
        userId: targetUserId,
        plan: planId ?? 'trial',
        planStatus: nextStatus,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscription.id,
        trialEndsAt,
        currentPeriodStart: currentPeriodStart ?? undefined,
        currentPeriodEnd: currentPeriodEnd ?? undefined,
        billingCurrency,
        cancelAtPeriodEnd: nextCancelAtPeriodEnd,
        cancelAt: subscription.cancel_at
          ? new Date(subscription.cancel_at * 1000)
          : null,
        updatedAt: new Date()
      });
    }

    const previousPlanStatus = (subRow?.planStatus ?? 'active') as PlanStatus;
    const previousCancelAtPeriodEnd = Boolean(subRow?.cancelAtPeriodEnd);

    return {
      userId: targetUserId,
      previousPlanStatus,
      nextPlanStatus: nextStatus,
      previousCancelAtPeriodEnd,
      nextCancelAtPeriodEnd
    };
  }

  async applySubscriptionDeleted(
    subscription: Stripe.Subscription
  ): Promise<{ userId: string } | null> {
    const customerId =
      typeof subscription.customer === 'string'
        ? subscription.customer
        : subscription.customer.id;

    const subRow = await this.subscriptions.findByStripeCustomerId(customerId);
    const targetUserId = await this._resolveTargetUserId(subscription, subRow);

    if (!targetUserId) {
      return null;
    }

    const existingSub =
      subRow ?? (await this.subscriptions.findByUserId(targetUserId));
    if (existingSub) {
      await this.subscriptions.updateByUserId(targetUserId, {
        planStatus: 'canceled',
        stripeSubscriptionId: null,
        cancelAtPeriodEnd: false,
        cancelAt: null,
        updatedAt: new Date()
      });
    }

    return { userId: targetUserId };
  }

  async applyInvoicePaymentFailed(
    invoice: Stripe.Invoice
  ): Promise<{ userId: string } | null> {
    const customerId =
      typeof invoice.customer === 'string'
        ? invoice.customer
        : invoice.customer?.id;

    if (!customerId) return null;

    const targetUserId = await this.findUserIdByStripeCustomer(customerId);
    if (!targetUserId) {
      return null;
    }

    const subRow = await this.subscriptions.findByStripeCustomerId(customerId);
    const existingSub =
      subRow ?? (await this.subscriptions.findByUserId(targetUserId));
    if (existingSub) {
      await this.subscriptions.updateByUserId(targetUserId, {
        planStatus: 'past_due',
        updatedAt: new Date()
      });
    }

    return { userId: targetUserId };
  }

  /**
   * Emits billing-notification emails driven by a `syncSubscriptionToOrg`
   * result — ported verbatim from the legacy `dispatchBillingEmailsFromSync`.
   * Dispatch is fire-and-forget (Trigger, by string id).
   */
  async dispatchBillingEmailsFromSync(
    result: SubscriptionSyncResult,
    options: DispatchOptions = {}
  ): Promise<void> {
    const { eventId, subscription } = options;
    const baseContext = {
      userId: result.userId,
      ...(eventId ? { eventId } : {})
    };

    if (
      result.previousPlanStatus !== 'active' &&
      result.nextPlanStatus === 'active'
    ) {
      await this._dispatchBillingEmail(
        { userId: result.userId, kind: 'active' },
        { ...baseContext, kind: 'active' }
      );
    } else if (result.nextPlanStatus === 'past_due') {
      await this._dispatchBillingEmail(
        { userId: result.userId, kind: 'past_due' },
        { ...baseContext, kind: 'past_due' }
      );
    }

    if (!result.previousCancelAtPeriodEnd && result.nextCancelAtPeriodEnd) {
      const cancelAt = subscription?.cancel_at
        ? new Date(subscription.cancel_at * 1000).toISOString()
        : undefined;
      await this._dispatchBillingEmail(
        { userId: result.userId, kind: 'cancel_scheduled', cancelAt },
        { ...baseContext, kind: 'cancel_scheduled' }
      );
    }
  }

  private _dispatchBillingEmail(
    payload: StripeSendBillingEmailPayload,
    context: Record<string, unknown>
  ): Promise<{ id: string } | null> {
    return triggerTask<AnyTask>('stripe-send-billing-email', payload, {
      context
    });
  }

  /**
   * The `processStripeEvent` switch, ported verbatim from the legacy webhook
   * route. Synchronous per-event handling; the caller owns idempotency
   * (`wasEventProcessed`) + recording (`recordProcessedStripeEvent`). Throws
   * propagate to the route, which returns 500 `process_failed` WITHOUT recording.
   */
  async processEvent(event: Stripe.Event): Promise<void> {
    switch (event.type) {
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        const result = await this.syncSubscriptionToOrg(subscription);
        if (!result) return;
        await this.dispatchBillingEmailsFromSync(result, {
          eventId: event.id,
          subscription
        });
        return;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const result = await this.applySubscriptionDeleted(subscription);
        if (!result) return;
        await this._dispatchBillingEmail(
          { userId: result.userId, kind: 'canceled' },
          { userId: result.userId, kind: 'canceled', eventId: event.id }
        );
        return;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const result = await this.applyInvoicePaymentFailed(invoice);
        if (!result) return;
        await this._dispatchBillingEmail(
          { userId: result.userId, kind: 'past_due' },
          { userId: result.userId, kind: 'past_due', eventId: event.id }
        );
        return;
      }

      case 'invoice.payment_succeeded':
        // Subscription.updated carries the actual status flip — no-op here.
        return;

      case 'charge.failed': {
        const charge = event.data.object as Stripe.Charge;
        const code = charge.failure_code ?? charge.outcome?.reason ?? '';
        if (
          code !== 'authentication_required' &&
          code !== 'card_declined' &&
          code !== 'try_again_later'
        ) {
          return;
        }
        const customerId =
          typeof charge.customer === 'string'
            ? charge.customer
            : charge.customer?.id;
        if (!customerId) return;
        const userId = await this.findUserIdByStripeCustomer(customerId);
        if (!userId) return;
        await this._dispatchBillingEmail(
          { userId, kind: 'failed_auth' },
          { userId, kind: 'failed_auth', eventId: event.id }
        );
        return;
      }

      default:
        logger.info('Unhandled Stripe event, recorded only', {
          eventId: event.id,
          type: event.type
        });
    }
  }

  /**
   * Billing state for an organization (the data half of the legacy Next
   * `requireBillingActive` gate; the redirect gate is re-implemented web-app-side
   * in Task 15). Resolves the org owner's subscription and derives the two
   * inactivity signals the gate needs.
   */
  async getBillingState(orgId: string): Promise<BillingState> {
    const ownerUserId = await this.subscriptions.findOwnerUserId(orgId);
    const sub = ownerUserId
      ? await this.subscriptions.findByUserId(ownerUserId)
      : null;

    const plan = sub?.plan ?? null;
    const planStatus = sub?.planStatus ?? null;
    const trialEndsAt = sub?.trialEndsAt ?? null;

    const inactive = isBillingInactive(planStatus);
    const trialExpired = isTrialExpired(plan, trialEndsAt);

    return {
      plan,
      planStatus,
      trialEndsAt,
      isBillingInactive: inactive,
      isTrialExpired: trialExpired,
      active: !inactive && !trialExpired
    };
  }
}
