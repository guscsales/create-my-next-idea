// Value import used only in a `typeof` type query below — this is the injected
// Drizzle client's type. Importing the value keeps the client's lazy singleton
// untouched (no connection opens at import time).
import { type db, schema } from '@repo/db';
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  or,
  sql
} from 'drizzle-orm';

/** The injected Drizzle client type (see `factory.ts` for the wiring). */
export type Database = typeof db;

export type SortDirection = 'asc' | 'desc';
export type UserSortField = 'name' | 'email' | 'createdAt';

export interface ListUsersQuery {
  page: number;
  pageSize: number;
  sortBy: UserSortField;
  sortDirection: SortDirection;
  search?: string;
  organizationId?: string;
}

export interface InsertUserValues {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export interface UpdateUserValues {
  name?: string;
  email?: string;
  image?: string | null;
  role?: 'admin' | 'user';
}

const sortColumns = {
  name: schema.users.name,
  email: schema.users.email,
  createdAt: schema.users.createdAt
} as const;

/**
 * Data-access layer for the Users module. Every Drizzle query lives here so the
 * service stays library-agnostic. Holds ZERO business rules — validation,
 * pagination shaping, and diff-based sync belong to `UserService`. The db client
 * is injected (see `factory.ts`) so integration tests can pass a real client.
 */
export class UserRepository {
  constructor(private readonly db: Database) {}

  /**
   * Runs the paginated + sorted + filtered list query alongside the total
   * count. Returns raw `{ rows, total }`; the service shapes `PaginatedResult`.
   * SQL semantics are preserved verbatim from the legacy `listUsers`.
   */
  async list(
    params: ListUsersQuery
  ): Promise<{ rows: UserListRow[]; total: number }> {
    const { page, pageSize, sortBy, sortDirection, search, organizationId } =
      params;
    const offset = (page - 1) * pageSize;
    const column = sortColumns[sortBy];
    const orderFn = sortDirection === 'desc' ? desc : asc;

    const conditions = [];

    if (search) {
      conditions.push(
        or(
          ilike(schema.users.name, `%${search}%`),
          ilike(schema.users.email, `%${search}%`)
        )!
      );
    }

    if (organizationId) {
      const orgUserIds = this.db
        .select({ userId: schema.members.userId })
        .from(schema.members)
        .where(eq(schema.members.organizationId, organizationId));
      conditions.push(inArray(schema.users.id, orgUserIds));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const organizationsSq = this.db
      .select({
        userId: schema.members.userId,
        organizations: sql<
          { id: string; name: string }[]
        >`coalesce(json_agg(json_build_object('id', ${schema.organizations.id}, 'name', ${schema.organizations.name}) order by ${schema.organizations.name}) filter (where ${schema.organizations.id} is not null), '[]')`.as(
          'organizations'
        )
      })
      .from(schema.members)
      .innerJoin(
        schema.organizations,
        eq(schema.members.organizationId, schema.organizations.id)
      )
      .groupBy(schema.members.userId)
      .as('user_orgs');

    const [data, [{ total }]] = await Promise.all([
      this.db
        .select({
          id: schema.users.id,
          name: schema.users.name,
          email: schema.users.email,
          emailVerified: schema.users.emailVerified,
          image: schema.users.image,
          role: schema.users.role,
          banned: schema.users.banned,
          banReason: schema.users.banReason,
          banExpires: schema.users.banExpires,
          active: schema.users.active,
          activeOrganizationId: schema.users.activeOrganizationId,
          createdAt: schema.users.createdAt,
          updatedAt: schema.users.updatedAt,
          organizations: organizationsSq.organizations
        })
        .from(schema.users)
        .leftJoin(organizationsSq, eq(schema.users.id, organizationsSq.userId))
        .where(where)
        .orderBy(orderFn(column))
        .limit(pageSize)
        .offset(offset),
      this.db.select({ total: count() }).from(schema.users).where(where)
    ]);

    return {
      rows: data.map((row) => ({
        ...row,
        organizations: row.organizations ?? []
      })),
      total
    };
  }

  /** First user id matching an email, or undefined. Used for uniqueness checks. */
  async findByEmail(email: string): Promise<{ id: string } | undefined> {
    const [existing] = await this.db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1);
    return existing;
  }

  /** Verification info for the resend-verification flow, or undefined. */
  async findVerificationInfoById(
    id: string
  ): Promise<{ email: string; emailVerified: boolean } | undefined> {
    const [user] = await this.db
      .select({
        email: schema.users.email,
        emailVerified: schema.users.emailVerified
      })
      .from(schema.users)
      .where(eq(schema.users.id, id))
      .limit(1);
    return user;
  }

  async insert(
    values: InsertUserValues
  ): Promise<typeof schema.users.$inferSelect> {
    const [user] = await this.db
      .insert(schema.users)
      .values(values)
      .returning();
    return user;
  }

  /** Updates a user; returns the updated row or undefined if no row matched. */
  async update(
    id: string,
    values: UpdateUserValues
  ): Promise<typeof schema.users.$inferSelect | undefined> {
    const [user] = await this.db
      .update(schema.users)
      .set(values)
      .where(eq(schema.users.id, id))
      .returning();
    return user;
  }

  /** Deletes a user; returns the deleted id or undefined if no row matched. */
  async delete(id: string): Promise<{ id: string } | undefined> {
    const [user] = await this.db
      .delete(schema.users)
      .where(eq(schema.users.id, id))
      .returning({ id: schema.users.id });
    return user;
  }

  /** Sets the `active` flag; returns the updated row or undefined. */
  async setActive(
    id: string,
    active: boolean
  ): Promise<typeof schema.users.$inferSelect | undefined> {
    const [user] = await this.db
      .update(schema.users)
      .set({ active })
      .where(eq(schema.users.id, id))
      .returning();
    return user;
  }

  async listOrganizations(userId: string) {
    return this.db
      .select({
        memberId: schema.members.id,
        role: schema.members.role,
        organizationId: schema.organizations.id,
        organizationName: schema.organizations.name,
        organizationSlug: schema.organizations.slug
      })
      .from(schema.members)
      .innerJoin(
        schema.organizations,
        eq(schema.members.organizationId, schema.organizations.id)
      )
      .where(eq(schema.members.userId, userId));
  }

  /** Current memberships (id + organizationId) for diff-based sync. */
  async currentMemberships(
    userId: string
  ): Promise<{ id: string; organizationId: string }[]> {
    return this.db
      .select({
        id: schema.members.id,
        organizationId: schema.members.organizationId
      })
      .from(schema.members)
      .where(eq(schema.members.userId, userId));
  }

  async removeMemberships(memberIds: string[]): Promise<void> {
    if (memberIds.length === 0) return;
    await this.db
      .delete(schema.members)
      .where(inArray(schema.members.id, memberIds));
  }

  async addMemberships(
    values: {
      id: string;
      organizationId: string;
      userId: string;
      role: string;
    }[]
  ): Promise<void> {
    if (values.length === 0) return;
    await this.db.insert(schema.members).values(values);
  }

  /** Membership row (id) for a (user, org) pair, or undefined. */
  async findMembership(
    userId: string,
    organizationId: string
  ): Promise<{ id: string } | undefined> {
    const [membership] = await this.db
      .select({ id: schema.members.id })
      .from(schema.members)
      .where(
        and(
          eq(schema.members.userId, userId),
          eq(schema.members.organizationId, organizationId)
        )
      )
      .limit(1);
    return membership;
  }

  /**
   * Sets the user's `activeOrganizationId` preference AND mirrors it onto all of
   * the user's sessions inside a single transaction. Returns whether a user row
   * was updated so the service can raise `NotFoundError`.
   */
  async setActiveOrganizationTx(
    userId: string,
    organizationId: string | null
  ): Promise<{ userUpdated: boolean }> {
    return this.db.transaction(async (tx) => {
      const [user] = await tx
        .update(schema.users)
        .set({ activeOrganizationId: organizationId })
        .where(eq(schema.users.id, userId))
        .returning({ id: schema.users.id });

      if (!user) {
        return { userUpdated: false };
      }

      await tx
        .update(schema.sessions)
        .set({ activeOrganizationId: organizationId })
        .where(eq(schema.sessions.userId, userId));

      return { userUpdated: true };
    });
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
}

/** Shape of a row returned by `list` (selected columns + aggregated orgs). */
export interface UserListRow {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  role: string | null;
  banned: boolean | null;
  banReason: string | null;
  banExpires: Date | null;
  active: boolean | null;
  activeOrganizationId: string | null;
  createdAt: Date;
  updatedAt: Date;
  organizations: { id: string; name: string }[];
}
