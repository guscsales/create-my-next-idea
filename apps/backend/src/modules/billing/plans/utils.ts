import {
  PLANS,
  type Plan,
  type PlanId,
  TRIAL_DURATION_DAYS
} from '@repo/contracts/plans';

/**
 * Plan helpers — copied from `packages/factory/plans/utils.ts`. The legacy
 * `getTrialEndDate` used `date-fns#addDays`; this port uses native date math
 * (matching the Organizations module, which avoids adding a `date-fns` dep to
 * the backend). The result is identical: `from` + `TRIAL_DURATION_DAYS` days.
 */
export function getPlanById(planId: PlanId): Plan {
  return PLANS[planId];
}

export function isPaidPlan(planId: PlanId): boolean {
  return planId !== 'enterprise';
}

export function getTrialEndDate(from: Date = new Date()): Date {
  const end = new Date(from);
  end.setDate(end.getDate() + TRIAL_DURATION_DAYS);
  return end;
}
