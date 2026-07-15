import {
  PLAN_IDS,
  PLANS,
  type PlanId,
  PUBLIC_PLAN_IDS,
  TRIAL_DURATION_DAYS
} from '@repo/contracts/plans';
import { AppPageContent } from '@repo/ui/app-components/app-page-content';
import { AppPageHeader } from '@repo/ui/app-components/app-page-header';
import { PageSectionHeader } from '@repo/ui/app-components/page-section-header';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getI18n } from '@/app/admin/_i18n/server';
import { requireSession } from '@/lib/auth-guards';
import { fetchBillingOverview } from '@/lib/billing';
import { getCurrencyFromRequest } from '@/lib/geo-currency';
import { BillingOverview } from './_components/billing-overview';
import { LimitReachedAlert } from './_components/limit-reached-alert';
import { type PlanCardData, PlanPicker } from './_components/plan-picker';
import { UsageCard } from './_components/usage-card';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t('admin_billing_metadata_title') };
}

export default async function BillingPage() {
  const session = await requireSession('/admin/billing');
  const { t } = await getI18n();

  if (!session) {
    notFound();
  }

  const org = session.organization;
  if (!org) {
    notFound();
  }

  const displayCurrency = await getCurrencyFromRequest();
  const customLabel = t('admin_billing_custom_price');
  const suffixLabel = t('admin_billing_suffix_per_month');
  const customSuffixLabel = t('admin_billing_custom_suffix');

  const PUBLIC_SET = new Set<string>(PUBLIC_PLAN_IDS);
  const ALL_PLAN_SET = new Set<string>(PLAN_IDS);
  const effectivePlanId: PlanId = ALL_PLAN_SET.has(org.plan)
    ? (org.plan as PlanId)
    : 'trial';
  const safePlanId: PlanId = PUBLIC_SET.has(org.plan)
    ? (org.plan as PlanId)
    : 'starter';

  // Stripe-backed reads (plan prices, payment method, failed invoice) come from
  // the backend — the frontend-only web-app never runs the server Stripe SDK.
  const overview = await fetchBillingOverview({
    currency: displayCurrency,
    currentCurrency: org.billingCurrency,
    currentPlan: safePlanId,
    planStatus: org.planStatus
  });
  const paymentMethod = overview?.paymentMethod ?? null;
  const failedInvoice =
    org.planStatus === 'past_due' ? (overview?.failedInvoice ?? null) : null;
  const planPrices = overview?.prices ?? {};

  const plans: PlanCardData[] = PUBLIC_PLAN_IDS.map((id) => {
    const plan = PLANS[id];
    const price = planPrices[id] ?? null;
    const isCustom = price === null;
    return {
      id,
      name: t(plan.i18n.nameKey),
      blurb: t(plan.i18n.blurbKey),
      priceDisplay: isCustom ? customLabel : price.formatted,
      priceSuffix: isCustom ? customSuffixLabel || null : suffixLabel,
      features: plan.i18n.featureKeys.map((entry) =>
        'limitKey' in entry
          ? t(entry.key, { count: plan.limits[entry.limitKey] ?? 0 })
          : t(entry.key)
      ),
      highlight: plan.highlight,
      highlightLabel: plan.i18n.highlightLabelKey
        ? t(plan.i18n.highlightLabelKey)
        : null,
      isPaid: id !== 'enterprise'
    };
  });

  const effectivePlan = PLANS[effectivePlanId];
  const currentPlanName = t(effectivePlan.i18n.nameKey);

  const currentPlanPrice = overview?.currentPlanPrice ?? null;
  const planPriceLabel = currentPlanPrice
    ? `${currentPlanPrice.formatted} ${suffixLabel}`
    : null;
  const isTrialing = org.plan === 'trial';
  const hasActiveSubscription =
    !isTrialing && Boolean(org.stripeSubscriptionId);

  return (
    <>
      <AppPageHeader breadcrumbs={[{ label: t('admin_billing_breadcrumb') }]} />
      <PageSectionHeader
        eyebrow={t('admin_billing_section_eyebrow')}
        title={t('admin_billing_section_title')}
        description={t('admin_billing_section_description')}
      />
      <AppPageContent paddingX={false} paddingY={false}>
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 p-6">
          <BillingOverview
            organization={org}
            planName={currentPlanName}
            planPriceLabel={planPriceLabel}
            trialDurationDays={TRIAL_DURATION_DAYS}
            paymentMethod={paymentMethod}
            failedInvoice={failedInvoice}
          />
          <UsageCard
            usage={{}}
            limits={effectivePlan.limits}
            currentPeriodStart={org.currentPeriodStart ?? null}
            currentPeriodEnd={org.currentPeriodEnd}
            trialEndsAt={org.trialEndsAt}
            isTrial={isTrialing}
            trialDurationDays={TRIAL_DURATION_DAYS}
          />
          <div id="plans" />
          <Suspense>
            <LimitReachedAlert />
          </Suspense>
          <Suspense>
            <PlanPicker
              plans={plans}
              currentPlanId={safePlanId}
              isTrialing={isTrialing}
              hasActiveSubscription={hasActiveSubscription}
            />
          </Suspense>
        </div>
      </AppPageContent>
    </>
  );
}
