// LEGACY: superseded by apps/backend/src/modules/organizations — deleted in T16.
// Kept in place (copied, not moved) because the web-app still imports it via
// @legacy until the Eden client cutover (T15) and legacy deletion (T16).
import { db, schema } from '@repo/db';
import type { BusinessOffer } from '@repo/db/schemas';
import { asc, count, desc, eq, ilike, or } from 'drizzle-orm';
import { upsertMetadata } from '../../metadata/services/metadata-service';
import { generateApiKey } from '../../utils';

export type SortDirection = 'asc' | 'desc';

export type OrganizationSortField = 'name' | 'slug' | 'createdAt';

export interface ListOrganizationsParams {
  page?: number;
  pageSize?: number;
  sortBy?: OrganizationSortField;
  sortDirection?: SortDirection;
  search?: string;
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
  name: schema.organizations.name,
  slug: schema.organizations.slug,
  createdAt: schema.organizations.createdAt
} as const;

export async function listOrganizations({
  page = 1,
  pageSize = 20,
  sortBy = 'name',
  sortDirection = 'asc',
  search
}: ListOrganizationsParams = {}): Promise<
  PaginatedResult<typeof schema.organizations.$inferSelect>
> {
  const offset = (page - 1) * pageSize;
  const column = sortColumns[sortBy];
  const orderFn = sortDirection === 'desc' ? desc : asc;

  const where = search
    ? or(
        ilike(schema.organizations.name, `%${search}%`),
        ilike(schema.organizations.slug, `%${search}%`)
      )
    : undefined;

  const [data, [{ total }]] = await Promise.all([
    db
      .select()
      .from(schema.organizations)
      .where(where)
      .orderBy(orderFn(column))
      .limit(pageSize)
      .offset(offset),
    db.select({ total: count() }).from(schema.organizations).where(where)
  ]);

  return {
    data,
    pagination: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize)
    }
  };
}

export async function getOrganizationById(
  id: string
): Promise<typeof schema.organizations.$inferSelect | null> {
  const [organization] = await db
    .select()
    .from(schema.organizations)
    .where(eq(schema.organizations.id, id))
    .limit(1);

  return organization ?? null;
}

export interface CreateOrganizationParams {
  name: string;
  slug: string;
  logo?: string;
  businessDescription?: string;
  businessOffers?: BusinessOffer[];
}

export interface UpdateOrganizationParams {
  name?: string;
  slug?: string;
  logo?: string | null;
  businessDescription?: string | null;
  businessOffers?: BusinessOffer[];
}

export async function updateOrganization(
  id: string,
  params: UpdateOrganizationParams
): Promise<typeof schema.organizations.$inferSelect> {
  if (params.slug) {
    const existing = await db
      .select({ id: schema.organizations.id })
      .from(schema.organizations)
      .where(eq(schema.organizations.slug, params.slug))
      .limit(1);

    if (existing.length > 0 && existing[0].id !== id) {
      throw new Error('An organization with this slug already exists');
    }
  }

  const [organization] = await db
    .update(schema.organizations)
    .set(params)
    .where(eq(schema.organizations.id, id))
    .returning();

  if (!organization) {
    throw new Error('Organization not found');
  }

  return organization;
}

export async function deleteOrganization(id: string): Promise<void> {
  const [organization] = await db
    .delete(schema.organizations)
    .where(eq(schema.organizations.id, id))
    .returning({ id: schema.organizations.id });

  if (!organization) {
    throw new Error('Organization not found');
  }
}

export async function regenerateApiKey(
  orgId: string
): Promise<{ apiKey: string }> {
  const newKey = generateApiKey();
  const [updated] = await db
    .update(schema.organizations)
    .set({ apiKey: newKey })
    .where(eq(schema.organizations.id, orgId))
    .returning({ apiKey: schema.organizations.apiKey });

  if (!updated) {
    throw new Error('Organization not found');
  }

  return { apiKey: updated.apiKey! };
}

export async function getOrganizationByApiKey(
  apiKey: string
): Promise<typeof schema.organizations.$inferSelect | null> {
  const [organization] = await db
    .select()
    .from(schema.organizations)
    .where(eq(schema.organizations.apiKey, apiKey))
    .limit(1);

  return organization ?? null;
}

export async function createOrganization(
  params: CreateOrganizationParams
): Promise<typeof schema.organizations.$inferSelect> {
  const existing = await db
    .select({ id: schema.organizations.id })
    .from(schema.organizations)
    .where(eq(schema.organizations.slug, params.slug))
    .limit(1);

  if (existing.length > 0) {
    throw new Error('An organization with this slug already exists');
  }

  const id = crypto.randomUUID();

  const [[organization]] = await Promise.all([
    db
      .insert(schema.organizations)
      .values({
        id,
        name: params.name,
        slug: params.slug,
        logo: params.logo ?? null,
        businessDescription: params.businessDescription ?? null,
        businessOffers: params.businessOffers ?? [],
        apiKey: generateApiKey()
      })
      .returning(),
    await upsertMetadata(id, 'organization', {})
  ]);

  return organization;
}
