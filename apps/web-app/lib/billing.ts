import type { Currency, PlanId } from '@repo/contracts/plans';
import { backendGetJson } from './server-api';

/**
 * Client-safe billing view types + the server-side fetch that composes the
 * backend `GET /api/billing/overview` endpoint. These types mirror the backend
 * Stripe read shapes so the billing UI keeps working without importing the
 * server Stripe SDK. The fetch helper is server-only in practice (it forwards
 * the request cookie via `server-api`); the client billing components only
 * `import type` the shapes below, which erase at build.
 */
export interface DefaultPaymentMethod {
  brand: string;
  last4: string;
  expMonth: number;
  expYear: number;
}

export interface LatestFailedInvoice {
  failedAt: Date;
  declineReason: string;
}

export interface FormattedPrice {
  amount: number;
  currency: Currency;
  formatted: string;
}

interface BillingOverviewJSON {
  paymentMethod: DefaultPaymentMethod | null;
  failedInvoice: { failedAt: string; declineReason: string } | null;
  currentPlanPrice: FormattedPrice | null;
  prices: Record<string, FormattedPrice | null>;
}

export interface BillingOverview {
  paymentMethod: DefaultPaymentMethod | null;
  failedInvoice: LatestFailedInvoice | null;
  currentPlanPrice: FormattedPrice | null;
  prices: Record<string, FormattedPrice | null>;
}

export async function fetchBillingOverview(params: {
  currency: Currency;
  currentCurrency: Currency;
  currentPlan: PlanId;
  planStatus: string;
}): Promise<BillingOverview | null> {
  const search = new URLSearchParams({
    currency: params.currency,
    currentCurrency: params.currentCurrency,
    currentPlan: params.currentPlan,
    planStatus: params.planStatus
  });
  const data = await backendGetJson<BillingOverviewJSON>(
    `/api/billing/overview?${search.toString()}`
  );
  if (!data) return null;

  return {
    ...data,
    failedInvoice: data.failedInvoice
      ? {
          failedAt: new Date(data.failedInvoice.failedAt),
          declineReason: data.failedInvoice.declineReason
        }
      : null
  };
}
