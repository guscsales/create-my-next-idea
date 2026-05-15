import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    NEXT_PUBLIC_WEBSITE_URL: process.env.NEXT_PUBLIC_WEBSITE_URL
  }
}));

let listUserOrganizations: typeof import('../user-organization-service').listUserOrganizations;
let syncUserOrganizations: typeof import('../user-organization-service').syncUserOrganizations;
let listAllOrganizations: typeof import('../user-organization-service').listAllOrganizations;
let setUserActiveOrganization: typeof import('../user-organization-service').setUserActiveOrganization;
let UserNotAMemberOfOrganizationError: typeof import('../user-organization-service').UserNotAMemberOfOrganizationError;
let db: typeof import('@/packages/plugins/database/primary/client').db;
let schema: typeof import('@/packages/plugins/database/primary/schema-map').schema;

let testUserId: string;
let testOrg1Id: string;
let testOrg2Id: string;
let testOrg3Id: string;

beforeAll(async () => {
  const service = await import('../user-organization-service');
  listUserOrganizations = service.listUserOrganizations;
  syncUserOrganizations = service.syncUserOrganizations;
  listAllOrganizations = service.listAllOrganizations;
  setUserActiveOrganization = service.setUserActiveOrganization;
  UserNotAMemberOfOrganizationError = service.UserNotAMemberOfOrganizationError;

  const dbMod = await import('@/packages/plugins/database/primary/client');
  db = dbMod.db;

  const schemaMod = await import(
    '@/packages/plugins/database/primary/schema-map'
  );
  schema = schemaMod.schema;

  // Clean up from previous test runs
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.users);

  // Create test user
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

  // Create test organizations
  const [org1] = await db
    .insert(schema.organizations)
    .values({
      id: crypto.randomUUID(),
      name: 'Alpha Org',
      slug: 'alpha-org'
    })
    .returning();
  testOrg1Id = org1.id;

  const [org2] = await db
    .insert(schema.organizations)
    .values({
      id: crypto.randomUUID(),
      name: 'Beta Org',
      slug: 'beta-org'
    })
    .returning();
  testOrg2Id = org2.id;

  const [org3] = await db
    .insert(schema.organizations)
    .values({
      id: crypto.randomUUID(),
      name: 'Gamma Org',
      slug: 'gamma-org'
    })
    .returning();
  testOrg3Id = org3.id;
});

afterAll(async () => {
  await db.delete(schema.sessions);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
});

describe('User Organization Service - listAllOrganizations', () => {
  it('should return all organizations sorted by name', async () => {
    const orgs = await listAllOrganizations();

    expect(orgs).toHaveLength(3);
    expect(orgs[0].name).toBe('Alpha Org');
    expect(orgs[1].name).toBe('Beta Org');
    expect(orgs[2].name).toBe('Gamma Org');
    expect(orgs[0]).toHaveProperty('id');
    expect(orgs[0]).toHaveProperty('slug');
  });
});

describe('User Organization Service - listUserOrganizations', () => {
  it('should return empty array when user has no organizations', async () => {
    const memberships = await listUserOrganizations(testUserId);

    expect(memberships).toEqual([]);
  });
});

describe('User Organization Service - syncUserOrganizations', () => {
  it('should add organizations to a user', async () => {
    const result = await syncUserOrganizations(testUserId, [
      testOrg1Id,
      testOrg2Id
    ]);

    expect(result).toHaveLength(2);
    const orgIds = result.map((m) => m.organizationId);
    expect(orgIds).toContain(testOrg1Id);
    expect(orgIds).toContain(testOrg2Id);
    expect(result[0].role).toBe('member');
  });

  it('should list user organizations after sync', async () => {
    const memberships = await listUserOrganizations(testUserId);

    expect(memberships).toHaveLength(2);
    expect(memberships[0]).toHaveProperty('memberId');
    expect(memberships[0]).toHaveProperty('organizationName');
    expect(memberships[0]).toHaveProperty('organizationSlug');
  });

  it('should add new and remove old organizations', async () => {
    // Currently has org1, org2. Sync to org2, org3.
    const result = await syncUserOrganizations(testUserId, [
      testOrg2Id,
      testOrg3Id
    ]);

    expect(result).toHaveLength(2);
    const orgIds = result.map((m) => m.organizationId);
    expect(orgIds).toContain(testOrg2Id);
    expect(orgIds).toContain(testOrg3Id);
    expect(orgIds).not.toContain(testOrg1Id);
  });

  it('should remove all organizations when given empty array', async () => {
    const result = await syncUserOrganizations(testUserId, []);

    expect(result).toEqual([]);

    const memberships = await listUserOrganizations(testUserId);
    expect(memberships).toEqual([]);
  });

  it('should be idempotent when syncing same organizations', async () => {
    await syncUserOrganizations(testUserId, [testOrg1Id]);
    const result = await syncUserOrganizations(testUserId, [testOrg1Id]);

    expect(result).toHaveLength(1);
    expect(result[0].organizationId).toBe(testOrg1Id);
  });
});

describe('User Organization Service - setUserActiveOrganization', () => {
  let otherUserId: string;
  let session1Id: string;
  let session2Id: string;
  let otherSessionId: string;

  beforeAll(async () => {
    // Ensure user is a member of org1 and org2 for these tests
    await syncUserOrganizations(testUserId, [testOrg1Id, testOrg2Id]);

    // Create another user with its own session — should never be touched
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

    // Two sessions for testUser, one for otherUser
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
    await setUserActiveOrganization(testUserId, testOrg1Id);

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
    await setUserActiveOrganization(testUserId, testOrg2Id);

    const [otherSession] = await db
      .select({ activeOrganizationId: schema.sessions.activeOrganizationId })
      .from(schema.sessions)
      .where(eq(schema.sessions.id, otherSessionId));

    expect(otherSession.activeOrganizationId).toBe(testOrg3Id);
  });

  it('accepts null to clear the preference', async () => {
    await setUserActiveOrganization(testUserId, null);

    const [user] = await db
      .select({ activeOrganizationId: schema.users.activeOrganizationId })
      .from(schema.users)
      .where(eq(schema.users.id, testUserId));
    expect(user.activeOrganizationId).toBeNull();

    const sessions = await db
      .select({
        activeOrganizationId: schema.sessions.activeOrganizationId
      })
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, testUserId));
    for (const s of sessions) {
      expect(s.activeOrganizationId).toBeNull();
    }
  });

  it('rejects setting to an org the user is not a member of', async () => {
    await expect(
      setUserActiveOrganization(testUserId, testOrg3Id)
    ).rejects.toBeInstanceOf(UserNotAMemberOfOrganizationError);
  });
});
