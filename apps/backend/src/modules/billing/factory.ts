import { db } from '@repo/db';
import { BillingRecipientService } from './billing-recipient-service';
import { BillingService } from './billing-service';
import { StripeEventRepository } from './stripe-event-repository';
import { SubscriptionRepository } from './subscription-repository';
import { SubscriptionService } from './subscription-service';

let subscriptionRepository: SubscriptionRepository | undefined;
let stripeEventRepository: StripeEventRepository | undefined;
let subscriptionService: SubscriptionService | undefined;
let billingService: BillingService | undefined;
let billingRecipientService: BillingRecipientService | undefined;

function _getSubscriptionRepository(): SubscriptionRepository {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Tasks 10-12)
  return (subscriptionRepository ??= new SubscriptionRepository(db));
}

function _getStripeEventRepository(): StripeEventRepository {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Tasks 10-12)
  return (stripeEventRepository ??= new StripeEventRepository(db));
}

/**
 * Singleton `SubscriptionService` (read helpers + subscription writes) wired to
 * the shared Drizzle client. Consumed by the Stripe primitives and routes.
 */
export function getSubscriptionService(): SubscriptionService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Tasks 10-12)
  return (subscriptionService ??= new SubscriptionService(
    _getSubscriptionRepository()
  ));
}

/**
 * Singleton `BillingService` (Stripe event processing, subscription sync,
 * billing-email dispatch, billing state). Shares the one `SubscriptionRepository`
 * with `SubscriptionService` and owns the `StripeEventRepository` idempotency
 * ledger.
 */
export function getBillingService(): BillingService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Tasks 10-12)
  return (billingService ??= new BillingService(
    _getSubscriptionRepository(),
    _getStripeEventRepository()
  ));
}

/** Singleton `BillingRecipientService` (email recipient + locale resolution). */
export function getBillingRecipientService(): BillingRecipientService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton (the reference pattern from Tasks 10-12)
  return (billingRecipientService ??= new BillingRecipientService(
    _getSubscriptionRepository()
  ));
}
