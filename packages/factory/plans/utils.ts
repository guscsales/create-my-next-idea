// LEGACY: superseded by apps/backend/src/modules/billing — deleted in T16
import {
  PLANS,
  type Plan,
  type PlanId,
  TRIAL_DURATION_DAYS
} from '@repo/contracts/plans';
import { addDays } from 'date-fns';

export function getPlanById(planId: PlanId): Plan {
  return PLANS[planId];
}

export function isPaidPlan(planId: PlanId): boolean {
  return planId !== 'enterprise';
}

export function getTrialEndDate(from: Date = new Date()): Date {
  return addDays(from, TRIAL_DURATION_DAYS);
}
