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
import { db } from '@/packages/plugins/database/primary/client';
import { schema } from '@/packages/plugins/database/primary/schema-map';

export type SortDirection = 'asc' | 'desc';

export type UserSortField = 'name' | 'email' | 'createdAt';

export interface ListUsersParams {
  page?: number;
  pageSize?: number;
  sortBy?: UserSortField;
  sortDirection?: SortDirection;
  search?: string;
  organizationId?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

const sortColumns = {
  name: schema.users.name,
  email: schema.users.email,
  createdAt: schema.users.createdAt
} as const;

export async function listUsers({
  page = 1,
  pageSize = 20,
  sortBy = 'name',
  sortDirection = 'asc',
  search,
  organizationId
}: ListUsersParams = {}): Promise<
  PaginatedResult<typeof schema.users.$inferSelect>
> {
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
    const orgUserIds = db
      .select({ userId: schema.members.userId })
      .from(schema.members)
      .where(eq(schema.members.organizationId, organizationId));
    conditions.push(inArray(schema.users.id, orgUserIds));
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const organizationsSq = db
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
    db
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
    db.select({ total: count() }).from(schema.users).where(where)
  ]);

  return {
    data: data.map((row) => ({
      ...row,
      organizations: row.organizations ?? []
    })),
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    }
  };
}

export interface CreateUserParams {
  name: string;
  email: string;
  image?: string;
}

export interface UpdateUserParams {
  name?: string;
  email?: string;
  image?: string | null;
  role?: 'admin' | 'user';
}

export async function createUser(
  params: CreateUserParams
): Promise<typeof schema.users.$inferSelect> {
  const existing = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, params.email))
    .limit(1);

  if (existing.length > 0) {
    throw new Error('A user with this email already exists');
  }

  const id = crypto.randomUUID();

  const [user] = await db
    .insert(schema.users)
    .values({
      id,
      name: params.name,
      email: params.email,
      image: params.image ?? null
    })
    .returning();

  return user;
}

export async function updateUser(
  id: string,
  params: UpdateUserParams
): Promise<typeof schema.users.$inferSelect> {
  if (params.email) {
    const existing = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, params.email))
      .limit(1);

    if (existing.length > 0 && existing[0].id !== id) {
      throw new Error('A user with this email already exists');
    }
  }

  const [user] = await db
    .update(schema.users)
    .set(params)
    .where(eq(schema.users.id, id))
    .returning();

  if (!user) {
    throw new Error('User not found');
  }

  return user;
}

export async function deleteUser(id: string): Promise<void> {
  const [user] = await db
    .delete(schema.users)
    .where(eq(schema.users.id, id))
    .returning({ id: schema.users.id });

  if (!user) {
    throw new Error('User not found');
  }
}

export async function setUserActive(
  id: string,
  active: boolean
): Promise<typeof schema.users.$inferSelect> {
  const [user] = await db
    .update(schema.users)
    .set({ active })
    .where(eq(schema.users.id, id))
    .returning();

  if (!user) {
    throw new Error('User not found');
  }

  return user;
}
