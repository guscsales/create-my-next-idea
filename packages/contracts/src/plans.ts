export const PLAN_IDS = ['trial', 'starter', 'pro', 'enterprise'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export const PUBLIC_PLAN_IDS = ['starter', 'pro', 'enterprise'] as const;
export type PublicPlanId = (typeof PUBLIC_PLAN_IDS)[number];

export const PURCHASABLE_PLAN_IDS = ['starter', 'pro'] as const;
export type PurchasablePlanId = (typeof PURCHASABLE_PLAN_IDS)[number];

export const PLAN_STATUSES = [
  'active',
  'past_due',
  'canceled',
  'unpaid'
] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

export const SUPPORTED_CURRENCIES = ['usd', 'brl'] as const;
export type Currency = (typeof SUPPORTED_CURRENCIES)[number];

export const TRIAL_DURATION_DAYS = 14;

/** Maps a two-letter country code to the billing currency (pure helper). */
export function getCurrencyFromCountry(country: string | null): Currency {
  if (!country) return 'usd';
  return country.toUpperCase() === 'BR' ? 'brl' : 'usd';
}

export const PLAN_TIER_RANK: Record<PlanId, number> = {
  trial: 0,
  starter: 1,
  pro: 2,
  enterprise: 3
};

export interface PlanLimits {
  seats: number | null;
  organizations: number | null;
}

export type PlanLimitKey = keyof PlanLimits;

export type FeatureKeyEntry =
  | { key: string }
  | { key: string; limitKey: PlanLimitKey };

export interface PlanI18n {
  nameKey: string;
  blurbKey: string;
  ctaLabelKey: string;
  featureKeys: FeatureKeyEntry[];
  highlightLabelKey?: string;
}

export interface Plan {
  id: PlanId;
  limits: PlanLimits;
  trialDays: number;
  highlight: boolean;
  i18n: PlanI18n;
  ctaHref: string;
}

const TRIAL_LIMITS: PlanLimits = {
  seats: 1,
  organizations: 1
};

const STARTER_LIMITS: PlanLimits = {
  seats: 1,
  organizations: 1
};

const PRO_LIMITS: PlanLimits = {
  seats: 5,
  organizations: 3
};

const ENTERPRISE_LIMITS: PlanLimits = {
  seats: null,
  organizations: null
};

export const PLANS: Record<PlanId, Plan> = {
  trial: {
    id: 'trial',
    limits: TRIAL_LIMITS,
    trialDays: TRIAL_DURATION_DAYS,
    highlight: false,
    i18n: {
      nameKey: 'pricing_tier_trial_name',
      blurbKey: 'pricing_tier_trial_blurb',
      ctaLabelKey: 'pricing_tier_trial_cta',
      featureKeys: []
    },
    ctaHref: '/auth/signup'
  },
  starter: {
    id: 'starter',
    limits: STARTER_LIMITS,
    trialDays: TRIAL_DURATION_DAYS,
    highlight: false,
    i18n: {
      nameKey: 'pricing_tier_starter_name',
      blurbKey: 'pricing_tier_starter_blurb',
      ctaLabelKey: 'pricing_tier_starter_cta',
      featureKeys: [
        { key: 'pricing_tier_starter_feature_seats', limitKey: 'seats' },
        { key: 'pricing_tier_starter_feature_support' }
      ]
    },
    ctaHref: '/auth/signup?plan=starter'
  },
  pro: {
    id: 'pro',
    limits: PRO_LIMITS,
    trialDays: TRIAL_DURATION_DAYS,
    highlight: true,
    i18n: {
      nameKey: 'pricing_tier_pro_name',
      blurbKey: 'pricing_tier_pro_blurb',
      ctaLabelKey: 'pricing_tier_pro_cta',
      highlightLabelKey: 'pricing_highlight_most_popular',
      featureKeys: [
        { key: 'pricing_tier_pro_feature_seats', limitKey: 'seats' },
        { key: 'pricing_tier_pro_feature_support' }
      ]
    },
    ctaHref: '/auth/signup?plan=pro'
  },
  enterprise: {
    id: 'enterprise',
    limits: ENTERPRISE_LIMITS,
    trialDays: 0,
    highlight: false,
    i18n: {
      nameKey: 'pricing_tier_enterprise_name',
      blurbKey: 'pricing_tier_enterprise_blurb',
      ctaLabelKey: 'pricing_tier_enterprise_cta',
      featureKeys: [
        { key: 'pricing_tier_enterprise_feature1' },
        { key: 'pricing_tier_enterprise_feature2' },
        { key: 'pricing_tier_enterprise_feature3' }
      ]
    },
    ctaHref: '/contact?service=enterprise'
  }
};
