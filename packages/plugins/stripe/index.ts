// LEGACY: superseded by apps/backend/src/modules/billing — deleted in T16
export {
  type CreateHostedCheckoutSessionParams,
  createHostedCheckoutSession
} from './checkout';
export { getStripeClient } from './client';
export {
  type DefaultPaymentMethod,
  getDefaultPaymentMethod,
  getLatestFailedInvoice,
  getOrCreateStripeCustomer,
  getSubscriptionIdForOrg,
  getSubscriptionIdForUser,
  type LatestFailedInvoice
} from './customer';
export {
  type CreateBillingPortalSessionParams,
  createBillingPortalSession
} from './portal';
export {
  type UpdateSubscriptionPlanParams,
  updateSubscriptionPlan
} from './subscription';
export {
  StripeSignatureVerificationError,
  type VerifyAndParseParams,
  verifyAndParse
} from './webhook';
