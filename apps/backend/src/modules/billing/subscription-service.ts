import type { SubscriptionRow } from '@repo/db';
import type {
  SubscriptionRepository,
  UserBillingProfile
} from './subscription-repository';

/**
 * Read + light-write helpers over subscription rows — a class refactor of the
 * free functions in `packages/factory/subscriptions/services/subscription-service.ts`
 * plus the subscription writes the Stripe primitives (`customer`/`subscription`)
 * used to run inline. Library-agnostic: no Stripe SDK, no HTTP. All Drizzle
 * lives in the injected `SubscriptionRepository`.
 */
export class SubscriptionService {
  constructor(private readonly repo: SubscriptionRepository) {}

  getSubscriptionByUserId(userId: string): Promise<SubscriptionRow | null> {
    return this.repo.findByUserId(userId);
  }

  /**
   * Resolves the owner's subscription for an organization (member.role =
   * 'owner'). Returns null when the org has no owner or the owner has no row.
   */
  async getSubscriptionByOrganizationId(
    orgId: string
  ): Promise<SubscriptionRow | null> {
    const ownerUserId = await this.repo.findOwnerUserId(orgId);
    if (!ownerUserId) return null;
    return this.repo.findByUserId(ownerUserId);
  }

  getSubscriptionByStripeCustomerId(
    customerId: string
  ): Promise<SubscriptionRow | null> {
    return this.repo.findByStripeCustomerId(customerId);
  }

  resolveBillingOrgIdForUser(userId: string): Promise<string | null> {
    return this.repo.resolveBillingOrgIdForUser(userId);
  }

  getOwnerUserIdForOrganization(orgId: string): Promise<string | null> {
    return this.repo.findOwnerUserId(orgId);
  }

  getUserProfile(userId: string): Promise<UserBillingProfile | null> {
    return this.repo.findUserProfile(userId);
  }

  getOrganizationName(orgId: string): Promise<string | null> {
    return this.repo.findOrganizationName(orgId);
  }

  /** Attaches a Stripe customer id to an existing subscription row. */
  setStripeCustomerId(userId: string, customerId: string): Promise<void> {
    return this.repo.updateByUserId(userId, {
      stripeCustomerId: customerId,
      updatedAt: new Date()
    });
  }

  /** Creates a fresh trial subscription row carrying the new Stripe customer. */
  createTrialWithCustomer(userId: string, customerId: string): Promise<void> {
    return this.repo.insert({
      id: crypto.randomUUID(),
      userId,
      plan: 'trial',
      planStatus: 'active',
      stripeCustomerId: customerId,
      billingCurrency: 'usd',
      updatedAt: new Date()
    });
  }

  /** Persists a plan change (used after a Stripe price swap). */
  setPlan(userId: string, planId: string): Promise<void> {
    return this.repo.updateByUserId(userId, {
      plan: planId,
      updatedAt: new Date()
    });
  }
}
