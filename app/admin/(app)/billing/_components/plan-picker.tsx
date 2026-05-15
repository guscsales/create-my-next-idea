'use client';

import { CheckIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { PLAN_TIER_RANK, type PlanId } from '@/packages/factory/plans';
import { useI18n } from '@/packages/plugins/i18n';
import { cn } from '@/packages/ui/utils';

export interface PlanCardData {
  id: PlanId;
  name: string;
  blurb: string;
  priceDisplay: string;
  priceSuffix: string | null;
  features: string[];
  highlight: boolean;
  highlightLabel: string | null;
  isPaid: boolean;
}

interface PlanPickerProps {
  plans: PlanCardData[];
  currentPlanId: PlanId;
  isTrialing: boolean;
  hasActiveSubscription: boolean;
}

type CtaKind = 'current' | 'choose' | 'upgrade' | 'downgrade' | 'contact';

function resolveCtaKind(
  planId: PlanId,
  currentPlanId: PlanId,
  isTrialing: boolean
): CtaKind {
  if (planId === 'enterprise') return 'contact';
  if (isTrialing) return 'choose';
  if (planId === currentPlanId) return 'current';
  const planRank = PLAN_TIER_RANK[planId];
  const currentRank = PLAN_TIER_RANK[currentPlanId];
  return planRank > currentRank ? 'upgrade' : 'downgrade';
}

const CTA_LABEL_KEY: Record<Exclude<CtaKind, 'contact'>, string> = {
  current: 'admin_billing_current_plan',
  choose: 'admin_billing_choose_this_plan',
  upgrade: 'admin_billing_upgrade_to_plan',
  downgrade: 'admin_billing_downgrade_to_plan'
};

export function PlanPicker({
  plans,
  currentPlanId,
  isTrialing,
  hasActiveSubscription
}: PlanPickerProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [pendingPlanId, setPendingPlanId] = useState<PlanId | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (currentPlanId === 'enterprise') {
    return null;
  }

  async function handleSwitch(planId: PlanId) {
    setError(null);
    setPendingPlanId(planId);
    try {
      if (hasActiveSubscription) {
        const response = await fetch('/api/stripe/subscription', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ planId })
        });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        router.refresh();
        setPendingPlanId(null);
        return;
      }

      const response = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId })
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const { url } = (await response.json()) as { url: string };
      window.location.href = url;
    } catch (err) {
      setPendingPlanId(null);
      setError(err instanceof Error ? err.message : 'unknown_error');
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <div className="flex max-w-2xl flex-col gap-2.5">
        <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
          {t('admin_billing_choose_plan_eyebrow')}
        </span>
        <h2 className="font-heading text-[44px] leading-[3rem] font-medium tracking-[-0.015em] text-foreground">
          {t('admin_billing_choose_plan_title')}
        </h2>
        <p className="text-[15px] leading-[1.45] text-muted-foreground">
          {t('admin_billing_choose_plan_description')}
        </p>
        {error && (
          <p
            data-testid="plan-picker-error"
            className="text-sm text-destructive"
          >
            {t('admin_billing_checkout_error')}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {plans.map((plan) => {
          const isCurrent = plan.id === currentPlanId;
          const showCurrentBadge = isCurrent && !isTrialing;
          const showPopularBadge =
            plan.highlight && !showCurrentBadge && plan.highlightLabel;
          const cta = resolveCtaKind(plan.id, currentPlanId, isTrialing);
          const isPending = pendingPlanId === plan.id;
          const disableSwitch = pendingPlanId !== null;
          const isDarkCta =
            cta === 'choose' || cta === 'upgrade' || cta === 'downgrade';

          return (
            <div
              key={plan.id}
              data-testid={`plan-card-${plan.id}`}
              className={cn(
                'rounded-2xl bg-background p-2 ring-1 transition-shadow duration-300',
                plan.highlight
                  ? 'shadow-[0_32px_56px_-28px_rgba(35,35,35,0.32)] ring-foreground/15'
                  : 'shadow-[0_16px_32px_-24px_rgba(35,35,35,0.12)] ring-border'
              )}
            >
              <div className="flex h-full flex-col rounded-xl bg-muted/40 p-8">
                <div className="flex items-center justify-between pb-1">
                  <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted-foreground/70">
                    {plan.name}
                  </span>
                  {showCurrentBadge && (
                    <span
                      data-testid={`plan-current-badge-${plan.id}`}
                      className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-2.5 py-1"
                    >
                      <span className="size-1.5 shrink-0 rounded-full bg-emerald-600" />
                      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground">
                        {t('admin_billing_current_plan_badge')}
                      </span>
                    </span>
                  )}
                  {showPopularBadge && (
                    <span className="rounded-full bg-foreground px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-background">
                      {plan.highlightLabel}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-2 pt-6 pb-7">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-heading text-[44px] font-medium leading-[3rem] tracking-[-0.015em] text-foreground">
                      {plan.priceDisplay}
                    </span>
                    {plan.priceSuffix && (
                      <span className="text-[13px] leading-[1.15rem] text-muted-foreground">
                        {plan.priceSuffix}
                      </span>
                    )}
                  </div>
                  <p className="text-sm leading-[1.4] text-muted-foreground">
                    {plan.blurb}
                  </p>
                </div>

                <div className="h-px w-full bg-foreground/10" />

                <ul className="flex flex-1 flex-col gap-3 pt-6">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex items-start gap-2.5 text-sm leading-5 text-foreground"
                    >
                      <CheckIcon
                        className="mt-0.5 size-3.5 shrink-0"
                        strokeWidth={2.5}
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <div className="pt-8">
                  {cta === 'current' ? (
                    <button
                      type="button"
                      disabled
                      className="flex h-11 w-full items-center justify-center rounded-[10px] bg-transparent text-sm font-medium text-foreground opacity-50 ring-1 ring-inset ring-border"
                    >
                      {t('admin_billing_current_plan')}
                    </button>
                  ) : cta === 'contact' ? (
                    <button
                      type="button"
                      className="flex h-11 w-full cursor-pointer items-center justify-center rounded-[10px] bg-transparent text-sm font-medium text-foreground ring-1 ring-inset ring-border transition-colors hover:bg-muted/40"
                    >
                      {t('admin_billing_contact_sales')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSwitch(plan.id)}
                      disabled={disableSwitch}
                      data-testid={`plan-cta-${plan.id}`}
                      className={cn(
                        'flex h-11 w-full cursor-pointer items-center justify-center rounded-[10px] text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                        isDarkCta
                          ? 'bg-foreground text-background hover:bg-foreground/90'
                          : 'bg-transparent text-foreground ring-1 ring-inset ring-border hover:bg-muted/40'
                      )}
                    >
                      {isPending
                        ? t('admin_billing_checkout_loading')
                        : t(CTA_LABEL_KEY[cta])}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
