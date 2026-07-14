// Value import used only in a `typeof` type query below — this is the injected
// Drizzle client's type. Importing the value keeps the client's lazy singleton
// untouched (no connection opens at import time).
import { type db, schema, subscriptions } from '@repo/db';
import type { BusinessOffer } from '@repo/db/schemas';
import { and, asc, count, desc, eq, ilike, or, sql } from 'drizzle-orm';

/** The injected Drizzle client type (see `factory.ts` for the wiring). */
export type Database = typeof db;

export type SortDirection = 'asc' | 'desc';
export type OrganizationSortField = 'name' | 'slug' | 'createdAt';

export type OrganizationRow = typeof schema.organizations.$inferSelect;

export type MetadataRelationType = 'user' | 'organization' | 'global';

export interface ListOrganizationsQuery {
  page: number;
  pageSize: number;
  sortBy: OrganizationSortField;
  sortDirection: SortDirection;
  search?: string;
}

export interface InsertOrganizationValues {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  businessDescription: string | null;
  businessOffers: BusinessOffer[];
  apiKey: string;
}

export interface UpdateOrganizationValues {
  name?: string;
  slug?: string;
  logo?: string | null;
  businessDescription?: string | null;
  businessOffers?: BusinessOffer[];
}

export interface CreateTenantValues {
  orgId: string;
  orgName: string;
  slug: string;
  apiKey: string;
  memberId: string;
  subscriptionRowId: string;
  userId: string;
  plan: string;
  planStatus: string;
  trialEndsAt: Date;
  billingCurrency: 'usd' | 'brl';
}

export interface ResolvedTenant {
  orgId: string;
  slug: string;
  billingCurrency: 'usd' | 'brl';
  /** Nullable — the service applies the `getTrialEndDate()` fallback. */
  trialEndsAt: Date | null;
}

const sortColumns = {
  name: schema.organizations.name,
  slug: schema.organizations.slug,
  createdAt: schema.organizations.createdAt
} as const;

/**
 * Data-access layer for the Organizations module. Every Drizzle query lives here
 * so the service + auto-tenant logic stay library-agnostic. Holds ZERO business
 * rules — uniqueness checks, `PaginatedResult` shaping, and slug/name derivation
 * belong to `OrganizationService` / `AutoTenantService`. The db client is
 * injected (see `factory.ts`) so integration tests can pass a real client.
 */
export class OrganizationRepository {
  constructor(private readonly db: Database) {}

  /**
   * Paginated + sorted + filtered list alongside the total count. Returns the
   * full organization rows (SQL semantics preserved verbatim from the legacy
   * `listOrganizations`); the service shapes the `PaginatedResult`.
   */
  async list(
    params: ListOrganizationsQuery
  ): Promise<{ rows: OrganizationRow[]; total: number }> {
    const { page, pageSize, sortBy, sortDirection, search } = params;
    const offset = (page - 1) * pageSize;
    const column = sortColumns[sortBy];
    const orderFn = sortDirection === 'desc' ? desc : asc;

    const where = search
      ? or(
          ilike(schema.organizations.name, `%${search}%`),
          ilike(schema.organizations.slug, `%${search}%`)
        )
      : undefined;

    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select()
        .from(schema.organizations)
        .where(where)
        .orderBy(orderFn(column))
        .limit(pageSize)
        .offset(offset),
      this.db.select({ total: count() }).from(schema.organizations).where(where)
    ]);

    return { rows, total };
  }

  async findById(id: string): Promise<OrganizationRow | null> {
    const [organization] = await this.db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.id, id))
      .limit(1);
    return organization ?? null;
  }

  async findByApiKey(apiKey: string): Promise<OrganizationRow | null> {
    const [organization] = await this.db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.apiKey, apiKey))
      .limit(1);
    return organization ?? null;
  }

  /** First organization id matching a slug, or undefined. Uniqueness checks. */
  async findBySlug(slug: string): Promise<{ id: string } | undefined> {
    const [existing] = await this.db
      .select({ id: schema.organizations.id })
      .from(schema.organizations)
      .where(eq(schema.organizations.slug, slug))
      .limit(1);
    return existing;
  }

  async insert(values: InsertOrganizationValues): Promise<OrganizationRow> {
    const [organization] = await this.db
      .insert(schema.organizations)
      .values(values)
      .returning();
    return organization;
  }

  async update(
    id: string,
    values: UpdateOrganizationValues
  ): Promise<OrganizationRow | undefined> {
    const [organization] = await this.db
      .update(schema.organizations)
      .set(values)
      .where(eq(schema.organizations.id, id))
      .returning();
    return organization;
  }

  /** Deletes an organization; returns the deleted id or undefined if no match. */
  async delete(id: string): Promise<{ id: string } | undefined> {
    const [organization] = await this.db
      .delete(schema.organizations)
      .where(eq(schema.organizations.id, id))
      .returning({ id: schema.organizations.id });
    return organization;
  }

  /** Sets a new api key; returns the updated key or undefined if no match. */
  async setApiKey(
    id: string,
    apiKey: string
  ): Promise<{ apiKey: string | null } | undefined> {
    const [updated] = await this.db
      .update(schema.organizations)
      .set({ apiKey })
      .where(eq(schema.organizations.id, id))
      .returning({ apiKey: schema.organizations.apiKey });
    return updated;
  }

  async listAllOrganizations() {
    return this.db
      .select({
        id: schema.organizations.id,
        name: schema.organizations.name,
        slug: schema.organizations.slug
      })
      .from(schema.organizations)
      .orderBy(schema.organizations.name);
  }

  /** Members of an organization joined with their user rows. */
  async listMembers(organizationId: string) {
    return this.db
      .select({
        memberId: schema.members.id,
        role: schema.members.role,
        userId: schema.users.id,
        userName: schema.users.name,
        userEmail: schema.users.email,
        userImage: schema.users.image,
        createdAt: schema.members.createdAt
      })
      .from(schema.members)
      .innerJoin(schema.users, eq(schema.members.userId, schema.users.id))
      .where(eq(schema.members.organizationId, organizationId));
  }

  // --- Metadata (organization + generic relations) --------------------------

  async getMetadata(
    relationId: string,
    relationType: MetadataRelationType
  ): Promise<Record<string, unknown>> {
    const rows = await this.db
      .select({ key: schema.metadata.key, value: schema.metadata.value })
      .from(schema.metadata)
      .where(
        and(
          eq(schema.metadata.relationId, relationId),
          eq(schema.metadata.relationType, relationType)
        )
      );

    const result: Record<string, unknown> = {};
    for (const row of rows) {
      if (row.value === null) {
        result[row.key] = null;
        continue;
      }
      try {
        result[row.key] = JSON.parse(row.value);
      } catch {
        result[row.key] = row.value;
      }
    }

    return result;
  }

  async upsertMetadata(
    relationId: string,
    relationType: MetadataRelationType,
    entries: Record<string, unknown>
  ): Promise<void> {
    const keys = Object.keys(entries);
    if (keys.length === 0) return;

    const values = keys.map((key) => ({
      key,
      relationId,
      relationType,
      value:
        entries[key] === null || entries[key] === undefined
          ? null
          : typeof entries[key] === 'string'
            ? (entries[key] as string)
            : JSON.stringify(entries[key]),
      updatedAt: new Date()
    }));

    await this.db
      .insert(schema.metadata)
      .values(values)
      .onConflictDoUpdate({
        target: [schema.metadata.key, schema.metadata.relationId],
        set: {
          value: sql`EXCLUDED.value`,
          updatedAt: new Date()
        }
      });
  }

  // --- Auto-tenant creation --------------------------------------------------

  /**
   * If the user already owns a tenant (subscription + membership + org), backfill
   * their `activeOrganizationId` and return the resolved tenant; otherwise null.
   * Read + write composite ported verbatim from the legacy
   * `_resolveExistingTenantForUser` so the `user.create.after` /
   * `session.create.before` hooks stay idempotent.
   */
  async resolveExistingTenantForUser(
    userId: string
  ): Promise<ResolvedTenant | null> {
    const [sub] = await this.db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .limit(1);
    if (!sub) return null;

    const [memberRow] = await this.db
      .select({ organizationId: schema.members.organizationId })
      .from(schema.members)
      .where(eq(schema.members.userId, userId))
      .limit(1);
    if (!memberRow) return null;

    const [orgRow] = await this.db
      .select({
        id: schema.organizations.id,
        slug: schema.organizations.slug
      })
      .from(schema.organizations)
      .where(eq(schema.organizations.id, memberRow.organizationId))
      .limit(1);
    if (!orgRow) return null;

    await this.db
      .update(schema.users)
      .set({ activeOrganizationId: orgRow.id, updatedAt: new Date() })
      .where(eq(schema.users.id, userId));

    const billingCurrency =
      sub.billingCurrency === 'brl' ? ('brl' as const) : ('usd' as const);

    return {
      orgId: orgRow.id,
      slug: orgRow.slug,
      billingCurrency,
      trialEndsAt: sub.trialEndsAt
    };
  }

  /**
   * Creates org + owner membership + user-scoped trial subscription and points
   * the user's `activeOrganizationId` at the new org — all in one transaction.
   */
  async createTenantTx(values: CreateTenantValues): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(schema.organizations).values({
        id: values.orgId,
        name: values.orgName,
        slug: values.slug,
        apiKey: values.apiKey
      });

      await tx.insert(schema.members).values({
        id: values.memberId,
        organizationId: values.orgId,
        userId: values.userId,
        role: 'owner'
      });

      await tx.insert(subscriptions).values({
        id: values.subscriptionRowId,
        userId: values.userId,
        plan: values.plan,
        planStatus: values.planStatus,
        trialEndsAt: values.trialEndsAt,
        billingCurrency: values.billingCurrency,
        updatedAt: new Date()
      });

      await tx
        .update(schema.users)
        .set({ activeOrganizationId: values.orgId, updatedAt: new Date() })
        .where(eq(schema.users.id, values.userId));
    });
  }

  // --- Session backfill lookups ---------------------------------------------

  /** User fields needed to backfill a session's active organization. */
  async findUserForSessionBackfill(userId: string): Promise<
    | {
        activeOrganizationId: string | null;
        email: string;
        name: string;
      }
    | undefined
  > {
    const [user] = await this.db
      .select({
        activeOrganizationId: schema.users.activeOrganizationId,
        email: schema.users.email,
        name: schema.users.name
      })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1);
    return user;
  }

  /** First membership organization id for a user, or undefined. */
  async findFirstMembership(
    userId: string
  ): Promise<{ organizationId: string } | undefined> {
    const [membership] = await this.db
      .select({ organizationId: schema.members.organizationId })
      .from(schema.members)
      .where(eq(schema.members.userId, userId))
      .limit(1);
    return membership;
  }
}
