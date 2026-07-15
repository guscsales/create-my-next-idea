import { Elysia } from 'elysia';
import { billingRoutes } from './routes';

/**
 * Billing module: Stripe checkout/portal/subscription/cancel/resume + the
 * webhook (raw-body signature verification, inline event processing,
 * idempotency) + the org billing-state read. Ported from
 * `apps/web-app/app/api/stripe/**` and the billing/subscriptions/plans factory
 * services. `.use()`d in `src/index.ts`.
 */
export const billingModule = new Elysia({ name: 'billing-module' }).use(
  billingRoutes
);

export {
  getBillingRecipientService,
  getBillingService,
  getSubscriptionService
} from './factory';
