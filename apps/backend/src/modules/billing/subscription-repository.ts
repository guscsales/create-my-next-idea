// Value import used only in a `typeof` type query below — this is the injected
// Drizzle client's type. Importing the value keeps the client's lazy singleton
// untouched (no connection opens at import time).
import {
  type db,
  members,
  organizations,
  type SubscriptionRow,
  subscriptions,
  users
} from '@repo/db';
import { and, asc, eq } from 'drizzle-orm';

/** The injected Drizzle client type (see `factory.ts` for the wiring). */
export type Database = typeof db;

export type { SubscriptionRow };

export interface UserBillingProfile {
  id: string;
  name: string;
  email: string;
}

/** Fields updatable on a subscription row via `updateByUserId`. */
export type SubscriptionPatch = Partial<
  Omit<SubscriptionRow, 'id' | 'userId' | 'createdAt'>
>;

/** Values required to insert a subscription row. */
export interface InsertSubscriptionValues {
  id: string;
  userId: string;
  plan: string;
  planStatus: string;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  trialEndsAt?: Date | null;
  currentPeriodStart?: Date | null;
  currentPeriodEnd?: Date | null;
  billingCurrency: string;
  cancelAtPeriodEnd?: boolean;
  cancelAt?: Date | null;
  updatedAt: Date;
}

/**
 * Data-access layer for the Billing module. Every Drizzle query touching the
 * `subscription`, `member`, `organization`, and `user` tables lives here so the
 * services (`SubscriptionService`, `BillingService`) and the Stripe primitives
 * stay library-agnostic. Holds ZERO business rules. The db client is injected
 * (see `factory.ts`) so integration tests can pass a real client.
 */
export class SubscriptionRepository {
  constructor(private readonly db: Database) {}

  async findByUserId(userId: string): Promise<SubscriptionRow | null> {
    const [row] = await this.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .limit(1);
    return row ?? null;
  }

  async findByStripeCustomerId(
    customerId: string
  ): Promise<SubscriptionRow | null> {
    const [row] = await this.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.stripeCustomerId, customerId))
      .limit(1);
    return row ?? null;
  }

  /** Owner (member.role = 'owner') user id for an organization, or null. */
  async findOwnerUserId(orgId: string): Promise<string | null> {
    const [owner] = await this.db
      .select({ userId: members.userId })
      .from(members)
      .where(and(eq(members.organizationId, orgId), eq(members.role, 'owner')))
      .limit(1);
    return owner?.userId ?? null;
  }

  /**
   * Resolves the billing organization for a user: the active org if the user is
   * a member of it, otherwise their earliest membership. Ported verbatim from
   * the legacy `resolveBillingOrgIdForUser`.
   */
  async resolveBillingOrgIdForUser(userId: string): Promise<string | null> {
    const [user] = await this.db
      .select({ activeOrganizationId: users.activeOrganizationId })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (user?.activeOrganizationId) {
      const [membership] = await this.db
        .select({ id: members.id })
        .from(members)
        .where(
          and(
            eq(members.userId, userId),
            eq(members.organizationId, user.activeOrganizationId)
          )
        )
        .limit(1);
      if (membership) {
        return user.activeOrganizationId;
      }
    }

    const [first] = await this.db
      .select({ organizationId: members.organizationId })
      .from(members)
      .where(eq(members.userId, userId))
      .orderBy(asc(members.createdAt))
      .limit(1);
    return first?.organizationId ?? null;
  }

  async findUserProfile(userId: string): Promise<UserBillingProfile | null> {
    const [row] = await this.db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    return row ?? null;
  }

  async findOrganizationName(orgId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ name: organizations.name })
      .from(organizations)
      .where(eq(organizations.id, orgId))
      .limit(1);
    return row?.name ?? null;
  }

  async insert(values: InsertSubscriptionValues): Promise<void> {
    await this.db.insert(subscriptions).values(values);
  }

  async updateByUserId(
    userId: string,
    patch: SubscriptionPatch
  ): Promise<void> {
    await this.db
      .update(subscriptions)
      .set(patch)
      .where(eq(subscriptions.userId, userId));
  }
}
