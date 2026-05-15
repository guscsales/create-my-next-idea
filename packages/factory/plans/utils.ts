import { addDays } from 'date-fns';
import {
  PLANS,
  type Plan,
  type PlanId,
  TRIAL_DURATION_DAYS
} from './plans-config';

export function getPlanById(planId: PlanId): Plan {
  return PLANS[planId];
}

export function isPaidPlan(planId: PlanId): boolean {
  return planId !== 'enterprise';
}

export function getTrialEndDate(from: Date = new Date()): Date {
  return addDays(from, TRIAL_DURATION_DAYS);
}
