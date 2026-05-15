'use client';

import { format, type Locale } from 'date-fns';
import { AlertCircleIcon, ArrowRightIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { useDateLocale } from '@/app/admin/_i18n/use-date-locale';
import type { SessionOrganizationBilling } from '@/packages/plugins/auth/auth-service';
import { useI18n } from '@/packages/plugins/i18n';
import type {
  DefaultPaymentMethod,
  LatestFailedInvoice
} from '@/packages/plugins/stripe';
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle
} from '@/packages/ui/core-components/alert';
import { CancelSubscriptionDialog } from './cancel-subscription-dialog';

interface BillingOverviewProps {
  organization: SessionOrganizationBilling;
  planName: string;
  planPriceLabel: string | null;
  trialDurationDays: number;
  paymentMethod: DefaultPaymentMethod | null;
  failedInvoice: LatestFailedInvoice | null;
}

export function BillingOverview(props: BillingOverviewProps) {
  return <SubscriptionCard {...props} />;
}

function SubscriptionCard({
  organization,
  planName,
  planPriceLabel,
  trialDurationDays,
  paymentMethod,
  failedInvoice
}: BillingOverviewProps) {
  const { t } = useI18n();
  const dateLocale = useDateLocale();
  const router = useRouter();
  const [isManagePending, startManageTransition] = useTransition();
  const [isResumePending, startResumeTransition] = useTransition();
  const [cancelOpen, setCancelOpen] = useState(false);

  const status = organization.planStatus;
  const isTrial = organization.plan === 'trial';
  const isStudio = organization.plan === 'enterprise';
  const isActive = !isTrial && status === 'active';
  const isPastDue = status === 'past_due';
  const isExpiredTrial =
    isTrial &&
    organization.trialEndsAt !== null &&
    organization.trialEndsAt.getTime() < Date.now();
  const cancelScheduled =
    organization.cancelAtPeriodEnd && organization.cancelAt !== null;
  const cancelAtLabel =
    organization.cancelAt !== null
      ? format(organization.cancelAt, 'PPP', { locale: dateLocale })
      : '';

  function handleResume() {
    startResumeTransition(async () => {
      const response = await fetch('/api/stripe/resume', { method: 'POST' });
      if (!response.ok) {
        toast.error(t('admin_toast_subscription_resume_failed'));
        return;
      }
      toast.success(t('admin_toast_subscription_resumed'));
      router.refresh();
    });
  }

  function handleChoosePlan() {
    if (typeof window === 'undefined') return;
    const target = document.getElementById('plans');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.location.hash = '#plans';
    }
  }

  function handleManage() {
    startManageTransition(async () => {
      const response = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ returnUrl: window.location.href })
      });
      if (!response.ok) return;
      const { url } = (await response.json()) as { url: string };
      window.location.href = url;
    });
  }

  const subtitleKey = isTrial
    ? 'admin_billing_subtitle_trial'
    : isActive
      ? 'admin_billing_subtitle_active'
      : isPastDue
        ? 'admin_billing_subtitle_past_due'
        : 'admin_billing_subtitle_active';

  return (
    <div className="flex flex-col gap-3">
      {cancelScheduled && (
        <Alert variant="warning">
          <AlertCircleIcon />
          <AlertTitle>{t('admin_billing_cancel_scheduled_title')}</AlertTitle>
          <AlertDescription>
            {t('admin_billing_cancel_scheduled_body', {
              plan: planName,
              date: cancelAtLabel
            })}
          </AlertDescription>
          <AlertAction
            role="button"
            tabIndex={0}
            aria-disabled={isResumePending}
            onClick={isResumePending ? undefined : handleResume}
            onKeyDown={(e) => {
              if (isResumePending) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleResume();
              }
            }}
            className={
              isResumePending ? 'pointer-events-none opacity-50' : undefined
            }
          >
            {t('admin_billing_cancel_scheduled_action')}
          </AlertAction>
        </Alert>
      )}
      <div className="rounded-2xl bg-white p-2 shadow-[0_0_0_1px_#23232314,0_20px_40px_-24px_#2323232E]">
        <div className="flex flex-col rounded-xl bg-[#F5F5F7] p-8">
          <div className="flex items-start justify-between gap-6">
            <div className="flex flex-col gap-1">
              <span className="font-medium text-[11px] uppercase tracking-[0.16em] text-[#23232380]">
                {t('admin_billing_overview_eyebrow')}
              </span>
              <p className="text-sm leading-5 text-[#23232399]">
                {t(subtitleKey, { plan: planName })}
              </p>
            </div>
            <StatusPill status={status} isTrial={isTrial} t={t} />
          </div>

          <div className="flex items-baseline gap-3 pt-7 pb-2">
            <span className="font-['Source_Serif_4',ui-serif,serif] text-4xl/10 font-medium tracking-[-0.01em] text-[#232323]">
              {planName}
            </span>
            {planPriceLabel && !isTrial && (
              <span className="text-sm leading-5 text-[#23232380]">
                {planPriceLabel}
              </span>
            )}
          </div>

          {isTrial && organization.trialEndsAt && (
            <TrialTimelineCard
              trialEndsAt={organization.trialEndsAt}
              daysLeftOnTrial={organization.daysLeftOnTrial ?? 0}
              trialDurationDays={trialDurationDays}
              planPriceLabel={planPriceLabel}
              isExpired={isExpiredTrial}
              t={t}
              dateLocale={dateLocale}
            />
          )}

          {isActive && (
            <RenewalCard
              currentPeriodEnd={organization.currentPeriodEnd}
              planPriceLabel={planPriceLabel}
              currency={organization.billingCurrency}
              paymentMethod={paymentMethod}
              t={t}
              dateLocale={dateLocale}
            />
          )}

          {isPastDue && (
            <AlertCard
              failedInvoice={failedInvoice}
              currentPeriodEnd={organization.currentPeriodEnd}
              planName={planName}
              planPriceLabel={planPriceLabel}
              t={t}
              dateLocale={dateLocale}
            />
          )}

          <div className="mt-7 flex items-center justify-end gap-4 pt-5 shadow-[0_1px_0_#23232314_inset]">
            {!isTrial &&
              !isStudio &&
              !cancelScheduled &&
              status !== 'canceled' && (
                <button
                  type="button"
                  onClick={() => setCancelOpen(true)}
                  className="mr-auto cursor-pointer rounded-lg px-3.5 py-2.5 text-[13px] font-medium leading-4 text-[#B85450D9] transition-colors hover:bg-[#B854500F]"
                >
                  {t('admin_billing_cancel_subscription')}
                </button>
              )}
            {!isStudio && isPastDue && (
              <button
                type="button"
                onClick={handleManage}
                disabled={isManagePending}
                className="flex cursor-pointer items-center rounded-[10px] bg-[#232323] px-4 py-2.5 text-[13px] font-medium leading-4 text-white transition-colors hover:bg-[#1A1A1A] disabled:opacity-50"
              >
                {t('admin_billing_update_payment')}
              </button>
            )}
            {!isStudio && isActive && (
              <button
                type="button"
                onClick={handleManage}
                disabled={isManagePending}
                className="flex cursor-pointer items-center rounded-[10px] bg-[#232323] px-4 py-2.5 text-[13px] font-medium leading-4 text-white transition-colors hover:bg-[#1A1A1A] disabled:opacity-50"
              >
                {t('admin_billing_manage_subscription')}
              </button>
            )}
            {!isStudio && !isPastDue && (
              <button
                type="button"
                onClick={handleChoosePlan}
                className="flex cursor-pointer items-center gap-2 rounded-[10px] bg-[#232323] px-[18px] py-[11px] text-[13px] font-semibold leading-4 text-white transition-colors hover:bg-[#1A1A1A]"
              >
                {t('admin_billing_choose_plan_cta')}
                <ArrowRightIcon
                  className="size-3.5"
                  strokeWidth={2.5}
                  stroke="#FFFFFF"
                />
              </button>
            )}
          </div>
        </div>

        <CancelSubscriptionDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          currentPeriodEnd={organization.currentPeriodEnd}
        />
      </div>
    </div>
  );
}

function StatusPill({
  status,
  isTrial,
  t
}: {
  status: SessionOrganizationBilling['planStatus'];
  isTrial: boolean;
  t: (key: string, vars?: Record<string, string | number>) => string;
}) {
  const baseLabel =
    'inline-block font-semibold text-[11px] leading-3.5 uppercase tracking-[0.12em] text-[#232323]';
  if (isTrial) {
    return (
      <div className="flex items-center gap-1.5 rounded-full bg-[#D4A853] px-3 py-1.5">
        <span className="size-1.5 shrink-0 rounded-full bg-[#232323]" />
        <span className={baseLabel}>{t('admin_billing_status_trialing')}</span>
      </div>
    );
  }
  if (status === 'past_due' || status === 'unpaid' || status === 'canceled') {
    const labelKey =
      status === 'past_due'
        ? 'admin_billing_status_past_due'
        : status === 'unpaid'
          ? 'admin_billing_status_unpaid'
          : 'admin_billing_status_canceled';
    return (
      <div className="flex items-center gap-1.5 rounded-full bg-[#B854501F] px-3 py-1.5">
        <span className="size-1.5 shrink-0 rounded-full bg-[#B85450]" />
        <span className={baseLabel}>{t(labelKey)}</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1.5 rounded-full bg-[#2323230F] px-3 py-1.5">
      <span className="size-1.5 shrink-0 rounded-full bg-[#3A8E5C]" />
      <span className={baseLabel}>{t('admin_billing_status_active')}</span>
    </div>
  );
}

function TrialTimelineCard({
  trialEndsAt,
  daysLeftOnTrial,
  trialDurationDays,
  planPriceLabel,
  isExpired,
  t,
  dateLocale
}: {
  trialEndsAt: Date;
  daysLeftOnTrial: number;
  trialDurationDays: number;
  planPriceLabel: string | null;
  isExpired: boolean;
  t: (key: string, vars?: Record<string, string | number>) => string;
  dateLocale: Locale;
}) {
  const elapsed = Math.max(0, trialDurationDays - daysLeftOnTrial);
  const fillPercent = Math.min(
    100,
    Math.max(4, (elapsed / trialDurationDays) * 100)
  );
  const endsLabel = format(trialEndsAt, 'MMM d, yyyy', { locale: dateLocale });
  const daysLeftKey = isExpired
    ? 'admin_billing_trial_ended_short'
    : 'admin_billing_trial_days_left_short';
  const footerKey = isExpired
    ? 'admin_billing_trial_footer_expired'
    : 'admin_billing_trial_footer_pick_plan';

  return (
    <div className="mt-3 flex flex-col gap-3 rounded-[10px] bg-white p-5 shadow-[0_0_0_1px_#D4A85359_inset]">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-[11px] uppercase tracking-[0.16em] text-[#23232380]">
            {t('admin_billing_trial_eyebrow')}
          </span>
          <span className="font-medium text-[15px] leading-5 text-[#232323]">
            {t('admin_billing_trial_ends_label', { date: endsLabel })}
          </span>
        </div>
        <span className="font-['Source_Serif_4',ui-serif,serif] text-[28px] leading-8 font-medium text-[#232323]">
          {t(daysLeftKey, { days: daysLeftOnTrial })}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2323230F]">
        <div
          className="h-full bg-[#D4A853]"
          style={{ width: `${fillPercent}%` }}
        />
      </div>
      <p className="text-[13px] leading-[1.4] text-[#23232399]">
        {t(footerKey, {
          price: planPriceLabel ?? '',
          date: endsLabel
        })}
      </p>
    </div>
  );
}

function RenewalCard({
  currentPeriodEnd,
  planPriceLabel,
  currency,
  paymentMethod,
  t,
  dateLocale
}: {
  currentPeriodEnd: Date | null;
  planPriceLabel: string | null;
  currency: string;
  paymentMethod: DefaultPaymentMethod | null;
  t: (key: string, vars?: Record<string, string | number>) => string;
  dateLocale: Locale;
}) {
  const dateLabel = currentPeriodEnd
    ? format(currentPeriodEnd, 'MMM d, yyyy', { locale: dateLocale })
    : '—';

  return (
    <div className="mt-3 flex items-center justify-between gap-6 rounded-[10px] bg-white p-5 shadow-[0_0_0_1px_#23232314_inset]">
      <div className="flex flex-col gap-1">
        <span className="font-medium text-[11px] uppercase tracking-[0.16em] text-[#23232380]">
          {t('admin_billing_renews_eyebrow')}
        </span>
        <span className="font-['Source_Serif_4',ui-serif,serif] text-2xl/7 font-medium text-[#232323]">
          {dateLabel}
        </span>
        {planPriceLabel && (
          <span className="text-[13px] leading-[1.4] text-[#23232399]">
            {t('admin_billing_renews_helper', {
              price: planPriceLabel,
              currency: currency.toUpperCase()
            })}
          </span>
        )}
      </div>
      <PaymentMethodPreview paymentMethod={paymentMethod} t={t} />
    </div>
  );
}

function PaymentMethodPreview({
  paymentMethod,
  t
}: {
  paymentMethod: DefaultPaymentMethod | null;
  t: (key: string, vars?: Record<string, string | number>) => string;
}) {
  if (!paymentMethod) {
    return (
      <div className="flex items-center gap-3 rounded-lg bg-[#2323230A] px-3.5 py-2.5">
        <span className="text-[13px] leading-4 text-[#23232380]">
          {t('admin_billing_pm_add')}
        </span>
      </div>
    );
  }
  const expMonth = String(paymentMethod.expMonth).padStart(2, '0');
  const expYear = String(paymentMethod.expYear).slice(-2);
  const brandLabel = paymentMethod.brand.toUpperCase().slice(0, 5);

  return (
    <div className="flex items-center gap-3 rounded-lg bg-[#2323230A] px-3.5 py-2.5">
      <div className="flex h-6 w-9 items-center justify-center shrink-0 rounded-sm bg-[#232323]">
        <span className="font-bold text-[9px] tracking-[0.04em] text-white">
          {brandLabel}
        </span>
      </div>
      <div className="flex flex-col gap-0.5">
        <span className="font-medium text-[13px] leading-4 text-[#232323]">
          {t('admin_billing_pm_brand_ending', {
            brand: _capitalize(paymentMethod.brand),
            last4: paymentMethod.last4
          })}
        </span>
        <span className="text-[11px] leading-3.5 text-[#23232380]">
          {t('admin_billing_pm_exp', {
            month: expMonth,
            year: expYear
          })}
        </span>
      </div>
    </div>
  );
}

function AlertCard({
  failedInvoice,
  currentPeriodEnd,
  planName,
  planPriceLabel,
  t,
  dateLocale
}: {
  failedInvoice: LatestFailedInvoice | null;
  currentPeriodEnd: Date | null;
  planName: string;
  planPriceLabel: string | null;
  t: (key: string, vars?: Record<string, string | number>) => string;
  dateLocale: Locale;
}) {
  const failedAt = failedInvoice?.failedAt ?? new Date();
  const failedAtLabel = format(failedAt, 'MMM d, yyyy', {
    locale: dateLocale
  });
  const graceEnd = currentPeriodEnd
    ? new Date(currentPeriodEnd.getTime() + 7 * 24 * 60 * 60 * 1000)
    : null;
  const graceLabel = graceEnd
    ? format(graceEnd, 'MMM d', { locale: dateLocale })
    : null;
  const declineReason =
    failedInvoice?.declineReason ?? t('admin_billing_pastdue_default_reason');

  return (
    <div className="mt-3 flex items-start gap-3.5 rounded-[10px] bg-[#B854500F] px-5 py-[18px] shadow-[0_0_0_1px_#B8545033_inset]">
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#B854501F]">
        <AlertCircleIcon
          className="size-4"
          strokeWidth={2.5}
          stroke="#B85450"
        />
      </div>
      <div className="flex grow flex-col gap-1.5">
        <span className="font-semibold text-sm leading-[1.3] text-[#232323]">
          {t('admin_billing_pastdue_headline', { date: failedAtLabel })}
        </span>
        <p className="text-[13px] leading-[1.4] text-[#232323B3]">
          {graceLabel
            ? t('admin_billing_pastdue_body', {
                price: planPriceLabel ?? '',
                plan: planName,
                date: graceLabel
              })
            : t('admin_billing_pastdue_body_no_grace', {
                price: planPriceLabel ?? '',
                plan: planName
              })}
        </p>
        <div className="flex items-center gap-2 pt-1">
          <span className="font-medium text-[11px] uppercase tracking-[0.16em] text-[#23232380]">
            {t('admin_billing_pastdue_last_error')}
          </span>
          <span className="font-medium text-[13px] leading-4 text-[#232323]">
            {declineReason}
          </span>
        </div>
      </div>
    </div>
  );
}

function _capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}
