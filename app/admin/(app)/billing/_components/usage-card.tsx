'use client';

import { format, type Locale, subMonths } from 'date-fns';
import { useDateLocale } from '@/app/admin/_i18n/use-date-locale';
import type { PlanLimits } from '@/packages/factory/plans';
import { useI18n } from '@/packages/plugins/i18n';

export interface UsageCardData {
  organizations?: number;
  seats?: number;
}

interface UsageCardProps {
  usage: UsageCardData;
  limits: PlanLimits;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  trialEndsAt: Date | null;
  isTrial: boolean;
  trialDurationDays: number;
}

export function UsageCard({
  usage,
  limits,
  currentPeriodStart,
  currentPeriodEnd,
  trialEndsAt,
  isTrial,
  trialDurationDays
}: UsageCardProps) {
  const { t, locale } = useI18n();
  const dateLocale = useDateLocale();

  const periodLabel = _resolvePeriodLabel({
    isTrial,
    currentPeriodStart,
    currentPeriodEnd,
    trialEndsAt,
    trialDurationDays,
    dateLocale
  });

  return (
    <div className="rounded-2xl bg-white p-2 shadow-[0_0_0_1px_#23232314,0_20px_40px_-24px_#2323232E]">
      <div className="flex flex-col rounded-xl bg-[#F5F5F7] p-8">
        <div className="flex items-start justify-between gap-6">
          <div className="flex flex-col gap-1">
            <span className="font-medium text-[11px] uppercase tracking-[0.16em] text-[#23232380]">
              {t('admin_billing_usage_eyebrow')}
            </span>
            <p className="text-sm leading-5 text-[#23232399]">
              {t('admin_billing_usage_subtitle')}
            </p>
          </div>
          {periodLabel && (
            <div className="flex items-center rounded-full bg-[#2323230F] px-3 py-1.5">
              <span className="font-medium text-[11px] uppercase tracking-[0.12em] text-[#232323B3]">
                {periodLabel}
              </span>
            </div>
          )}
        </div>
        <div className="flex flex-col pt-7">
          <UsageRow
            label={t('admin_billing_usage_orgs_label')}
            helper={t('admin_billing_usage_orgs_helper')}
            used={usage.organizations ?? 0}
            limit={limits.organizations}
            locale={locale}
          />
          <UsageRow
            label={t('admin_billing_usage_seats_label')}
            helper={t('admin_billing_usage_seats_helper')}
            used={usage.seats ?? 0}
            limit={limits.seats}
            locale={locale}
          />
        </div>
      </div>
    </div>
  );
}

function UsageRow({
  label,
  helper,
  used,
  limit,
  locale,
  accent = 'ink'
}: {
  label: string;
  helper: string;
  used: number;
  limit: number | null;
  locale: string;
  accent?: 'ink' | 'gold';
}) {
  const fillPercent =
    limit && limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  const usedFormatted = new Intl.NumberFormat(locale).format(used);
  const limitFormatted =
    limit !== null ? new Intl.NumberFormat(locale).format(limit) : null;
  const fillColor = accent === 'gold' ? 'bg-[#D4A853]' : 'bg-[#232323]';

  return (
    <div className="flex flex-col gap-2.5 py-[18px] shadow-[0_1px_0_#23232314_inset]">
      <div className="flex items-baseline justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <span className="font-medium text-[11px] uppercase tracking-[0.16em] text-[#23232380]">
            {label}
          </span>
          <span className="text-[13px] leading-[1.4] text-[#23232399]">
            {helper}
          </span>
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="font-['Source_Serif_4',ui-serif,serif] text-2xl/7 font-medium text-[#232323]">
            {usedFormatted}
          </span>
          {limitFormatted ? (
            <span className="text-[13px] leading-[1.4] text-[#23232380]">
              / {limitFormatted}
            </span>
          ) : (
            <span className="text-[18px] leading-5 text-[#23232380]">∞</span>
          )}
        </div>
      </div>
      {limit !== null && (
        <div className="h-1 w-full overflow-hidden rounded-full bg-[#2323230F]">
          <div
            className={`h-full ${fillColor}`}
            style={{ width: `${fillPercent}%` }}
          />
        </div>
      )}
    </div>
  );
}

function _resolvePeriodLabel({
  isTrial,
  currentPeriodStart,
  currentPeriodEnd,
  trialEndsAt,
  trialDurationDays,
  dateLocale
}: {
  isTrial: boolean;
  currentPeriodStart: Date | null;
  currentPeriodEnd: Date | null;
  trialEndsAt: Date | null;
  trialDurationDays: number;
  dateLocale: Locale;
}): string | null {
  if (isTrial && trialEndsAt) {
    const trialStart = new Date(
      trialEndsAt.getTime() - trialDurationDays * 24 * 60 * 60 * 1000
    );
    return `${format(trialStart, 'MMM d', { locale: dateLocale })} — ${format(trialEndsAt, 'MMM d', { locale: dateLocale })}`;
  }
  if (currentPeriodEnd) {
    const start = currentPeriodStart ?? subMonths(currentPeriodEnd, 1);
    return `${format(start, 'MMM d', { locale: dateLocale })} — ${format(currentPeriodEnd, 'MMM d', { locale: dateLocale })}`;
  }
  return null;
}
