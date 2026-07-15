import { PLANS, type PlanId, type PlanStatus } from '@repo/contracts/plans';
import { getAccountService } from '../metadata/factory';
import type { SubscriptionRepository } from './subscription-repository';

/**
 * Resolves the recipient + locale + plan context for a billing email — a class
 * refactor of `packages/factory/billing/services/billing-recipient-service.ts`.
 *
 * Consumed by the `stripe-send-billing-email` Trigger task (relocated in Task
 * 14); no Task-13 route uses it. Locale comes from the Metadata module's
 * `AccountService.getUserLocale` (cross-module reuse via the singleton factory,
 * the same pattern `auth.ts` uses for the Organizations factory).
 */
export type EmailLocale = 'en' | 'pt';

export interface BillingRecipient {
  email: string;
  name: string;
  locale: EmailLocale;
  planId: PlanId;
  planName: string;
  planStatus: PlanStatus;
  userId: string;
}

export class BillingRecipientService {
  constructor(private readonly subscriptions: SubscriptionRepository) {}

  async getBillingRecipientForUser(
    userId: string
  ): Promise<BillingRecipient | null> {
    const userRow = await this.subscriptions.findUserProfile(userId);
    if (!userRow) return null;

    const sub = await this.subscriptions.findByUserId(userId);

    const userLocale = await getAccountService().getUserLocale(userRow.id);
    const locale: EmailLocale = userLocale?.toLowerCase().startsWith('pt')
      ? 'pt'
      : 'en';

    const planId = (sub?.plan ?? 'trial') as PlanId;
    const planConfig = PLANS[planId];
    const planName = planId.charAt(0).toUpperCase() + planId.slice(1);

    return {
      email: userRow.email,
      name: userRow.name,
      locale,
      planId,
      planName: planConfig ? planName : 'Create My Next Idea',
      planStatus: (sub?.planStatus ?? 'active') as PlanStatus,
      userId: userRow.id
    };
  }

  async getBillingRecipientForOrg(
    orgId: string
  ): Promise<BillingRecipient | null> {
    const ownerId = await this.subscriptions.findOwnerUserId(orgId);
    if (!ownerId) return null;
    return this.getBillingRecipientForUser(ownerId);
  }
}
