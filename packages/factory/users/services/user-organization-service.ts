import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/packages/plugins/database/primary/client';
import { schema } from '@/packages/plugins/database/primary/schema-map';

export class UserNotAMemberOfOrganizationError extends Error {
  constructor(userId: string, organizationId: string) {
    super(`User ${userId} is not a member of organization ${organizationId}`);
    this.name = 'UserNotAMemberOfOrganizationError';
  }
}

export async function listUserOrganizations(userId: string) {
  const memberships = await db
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

  return memberships;
}

export async function syncUserOrganizations(
  userId: string,
  organizationIds: string[]
) {
  const currentMemberships = await db
    .select({
      id: schema.members.id,
      organizationId: schema.members.organizationId
    })
    .from(schema.members)
    .where(eq(schema.members.userId, userId));

  const currentOrgIds = currentMemberships.map((m) => m.organizationId);

  const toAdd = organizationIds.filter((id) => !currentOrgIds.includes(id));
  const toRemove = currentMemberships.filter(
    (m) => !organizationIds.includes(m.organizationId)
  );

  if (toRemove.length > 0) {
    await db.delete(schema.members).where(
      inArray(
        schema.members.id,
        toRemove.map((m) => m.id)
      )
    );
  }

  if (toAdd.length > 0) {
    await db.insert(schema.members).values(
      toAdd.map((orgId) => ({
        id: crypto.randomUUID(),
        organizationId: orgId,
        userId,
        role: 'member'
      }))
    );
  }

  return listUserOrganizations(userId);
}

export async function listOrganizationMembers(organizationId: string) {
  const members = await db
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

  return members;
}

export async function setUserActiveOrganization(
  userId: string,
  organizationId: string | null
): Promise<void> {
  if (organizationId) {
    const [membership] = await db
      .select({ id: schema.members.id })
      .from(schema.members)
      .where(
        and(
          eq(schema.members.userId, userId),
          eq(schema.members.organizationId, organizationId)
        )
      )
      .limit(1);

    if (!membership) {
      throw new UserNotAMemberOfOrganizationError(userId, organizationId);
    }
  }

  await db.transaction(async (tx) => {
    const [user] = await tx
      .update(schema.users)
      .set({ activeOrganizationId: organizationId })
      .where(eq(schema.users.id, userId))
      .returning({ id: schema.users.id });

    if (!user) {
      throw new Error('User not found');
    }

    await tx
      .update(schema.sessions)
      .set({ activeOrganizationId: organizationId })
      .where(eq(schema.sessions.userId, userId));
  });
}

export async function listAllOrganizations() {
  const organizations = await db
    .select({
      id: schema.organizations.id,
      name: schema.organizations.name,
      slug: schema.organizations.slug
    })
    .from(schema.organizations)
    .orderBy(schema.organizations.name);

  return organizations;
}
