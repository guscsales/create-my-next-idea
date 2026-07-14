import { db, schema } from '@repo/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConflictError } from '../../../lib/errors';
import { UserRepository } from '../user-repository';
import { UserService } from '../user-service';

/**
 * Integration tests for the Users module's organization-membership methods
 * against a real database. Ported from
 * `packages/factory/users/services/__tests__/user-organization-service.integration.test.ts`.
 * The "not a member" rejection now surfaces as the shared `ConflictError`
 * (mapped to 409) rather than the legacy `UserNotAMemberOfOrganizationError`.
 */
const service = new UserService(new UserRepository(db));

let testUserId: string;
let testOrg1Id: string;
let testOrg2Id: string;
let testOrg3Id: string;

beforeAll(async () => {
  await db.delete(schema.sessions);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.users);

  const [user] = await db
    .insert(schema.users)
    .values({
      id: crypto.randomUUID(),
      name: 'Test User',
      email: 'org-test-user@example.com',
      emailVerified: false
    })
    .returning();
  testUserId = user.id;

  const [org1] = await db
    .insert(schema.organizations)
    .values({ id: crypto.randomUUID(), name: 'Alpha Org', slug: 'alpha-org' })
    .returning();
  testOrg1Id = org1.id;

  const [org2] = await db
    .insert(schema.organizations)
    .values({ id: crypto.randomUUID(), name: 'Beta Org', slug: 'beta-org' })
    .returning();
  testOrg2Id = org2.id;

  const [org3] = await db
    .insert(schema.organizations)
    .values({ id: crypto.randomUUID(), name: 'Gamma Org', slug: 'gamma-org' })
    .returning();
  testOrg3Id = org3.id;
});

afterAll(async () => {
  await db.delete(schema.sessions);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
});

describe('UserService - listAllOrganizations', () => {
  it('returns all organizations sorted by name', async () => {
    const orgs = await service.listAllOrganizations();

    expect(orgs).toHaveLength(3);
    expect(orgs[0].name).toBe('Alpha Org');
    expect(orgs[1].name).toBe('Beta Org');
    expect(orgs[2].name).toBe('Gamma Org');
    expect(orgs[0]).toHaveProperty('id');
    expect(orgs[0]).toHaveProperty('slug');
  });
});

describe('UserService - listUserOrganizations', () => {
  it('returns an empty array when the user has no organizations', async () => {
    const memberships = await service.listUserOrganizations(testUserId);

    expect(memberships).toEqual([]);
  });
});

describe('UserService - syncUserOrganizations', () => {
  it('adds organizations to a user', async () => {
    const result = await service.syncUserOrganizations(testUserId, [
      testOrg1Id,
      testOrg2Id
    ]);

    expect(result).toHaveLength(2);
    const orgIds = result.map((m) => m.organizationId);
    expect(orgIds).toContain(testOrg1Id);
    expect(orgIds).toContain(testOrg2Id);
    expect(result[0].role).toBe('member');
  });

  it('lists user organizations after sync', async () => {
    const memberships = await service.listUserOrganizations(testUserId);

    expect(memberships).toHaveLength(2);
    expect(memberships[0]).toHaveProperty('memberId');
    expect(memberships[0]).toHaveProperty('organizationName');
    expect(memberships[0]).toHaveProperty('organizationSlug');
  });

  it('adds new and removes old organizations', async () => {
    const result = await service.syncUserOrganizations(testUserId, [
      testOrg2Id,
      testOrg3Id
    ]);

    expect(result).toHaveLength(2);
    const orgIds = result.map((m) => m.organizationId);
    expect(orgIds).toContain(testOrg2Id);
    expect(orgIds).toContain(testOrg3Id);
    expect(orgIds).not.toContain(testOrg1Id);
  });

  it('removes all organizations when given an empty array', async () => {
    const result = await service.syncUserOrganizations(testUserId, []);

    expect(result).toEqual([]);

    const memberships = await service.listUserOrganizations(testUserId);
    expect(memberships).toEqual([]);
  });

  it('is idempotent when syncing the same organizations', async () => {
    await service.syncUserOrganizations(testUserId, [testOrg1Id]);
    const result = await service.syncUserOrganizations(testUserId, [
      testOrg1Id
    ]);

    expect(result).toHaveLength(1);
    expect(result[0].organizationId).toBe(testOrg1Id);
  });
});

describe('UserService - setActiveOrganization', () => {
  let otherUserId: string;
  let session1Id: string;
  let session2Id: string;
  let otherSessionId: string;

  beforeAll(async () => {
    await service.syncUserOrganizations(testUserId, [testOrg1Id, testOrg2Id]);

    const [other] = await db
      .insert(schema.users)
      .values({
        id: crypto.randomUUID(),
        name: 'Other User',
        email: 'other-active-org-user@example.com',
        emailVerified: false
      })
      .returning();
    otherUserId = other.id;

    session1Id = crypto.randomUUID();
    session2Id = crypto.randomUUID();
    otherSessionId = crypto.randomUUID();

    await db.insert(schema.sessions).values([
      {
        id: session1Id,
        userId: testUserId,
        token: `token-${session1Id}`,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60)
      },
      {
        id: session2Id,
        userId: testUserId,
        token: `token-${session2Id}`,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60)
      },
      {
        id: otherSessionId,
        userId: otherUserId,
        token: `token-${otherSessionId}`,
        activeOrganizationId: testOrg3Id,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60)
      }
    ]);
  });

  it('updates the user preference and all the user sessions', async () => {
    await service.setActiveOrganization(testUserId, testOrg1Id);

    const [user] = await db
      .select({ activeOrganizationId: schema.users.activeOrganizationId })
      .from(schema.users)
      .where(eq(schema.users.id, testUserId));
    expect(user.activeOrganizationId).toBe(testOrg1Id);

    const sessions = await db
      .select({
        id: schema.sessions.id,
        activeOrganizationId: schema.sessions.activeOrganizationId
      })
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, testUserId));
    expect(sessions).toHaveLength(2);
    for (const s of sessions) {
      expect(s.activeOrganizationId).toBe(testOrg1Id);
    }
  });

  it("leaves other users' sessions untouched", async () => {
    await service.setActiveOrganization(testUserId, testOrg2Id);

    const [otherSession] = await db
      .select({ activeOrganizationId: schema.sessions.activeOrganizationId })
      .from(schema.sessions)
      .where(eq(schema.sessions.id, otherSessionId));

    expect(otherSession.activeOrganizationId).toBe(testOrg3Id);
  });

  it('accepts null to clear the preference', async () => {
    await service.setActiveOrganization(testUserId, null);

    const [user] = await db
      .select({ activeOrganizationId: schema.users.activeOrganizationId })
      .from(schema.users)
      .where(eq(schema.users.id, testUserId));
    expect(user.activeOrganizationId).toBeNull();

    const sessions = await db
      .select({ activeOrganizationId: schema.sessions.activeOrganizationId })
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, testUserId));
    for (const s of sessions) {
      expect(s.activeOrganizationId).toBeNull();
    }
  });

  it('rejects setting to an org the user is not a member of', async () => {
    await expect(
      service.setActiveOrganization(testUserId, testOrg3Id)
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
