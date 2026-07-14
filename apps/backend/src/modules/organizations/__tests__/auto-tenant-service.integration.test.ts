import { db, schema, subscriptions } from '@repo/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { AutoTenantService } from '../auto-tenant-service';
import { OrganizationRepository } from '../organization-repository';

/**
 * Integration tests for `AutoTenantService.createTenantForUser` against a real
 * database. Ported from
 * `packages/factory/organizations/services/__tests__/auto-tenant-service.integration.test.ts`,
 * limited to the behavior the reset codebase actually implements (org + owner
 * membership + trial subscription + activeOrganizationId). The legacy
 * content-language derivation is NOT present in the source service, so those
 * assertions are intentionally omitted (see the task report).
 */
const service = new AutoTenantService(new OrganizationRepository(db));

async function resetDb() {
  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(subscriptions);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
}

async function seedUser(id: string, email: string, name: string) {
  await db.insert(schema.users).values({
    id,
    name,
    email,
    emailVerified: false,
    active: true
  });
}

beforeEach(resetDb);
afterAll(resetDb);

describe('AutoTenantService.createTenantForUser', () => {
  it('creates a trial subscription (active, ~14d) for the user', async () => {
    const userId = crypto.randomUUID();
    await seedUser(userId, 'alice@example.com', 'Alice Doe');

    const before = Date.now();
    const result = await service.createTenantForUser({
      userId,
      name: 'Alice Doe',
      email: 'alice@example.com',
      acceptLanguage: 'en-US'
    });
    const after = Date.now();

    const [org] = await db.select().from(schema.organizations);
    expect(org.id).toBe(result.orgId);
    expect(org.name).toBe('Alice Doe');

    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId));
    expect(sub.plan).toBe('trial');
    expect(sub.planStatus).toBe('active');
    expect(sub.trialEndsAt).toBeInstanceOf(Date);

    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    const trialMs = sub.trialEndsAt!.getTime();
    expect(trialMs).toBeGreaterThanOrEqual(before + fourteenDaysMs - 2000);
    expect(trialMs).toBeLessThanOrEqual(after + fourteenDaysMs + 2000);
  });

  it('inserts a member row with role=owner', async () => {
    const userId = crypto.randomUUID();
    await seedUser(userId, 'bob@example.com', 'Bob Smith');

    const result = await service.createTenantForUser({
      userId,
      name: 'Bob Smith',
      email: 'bob@example.com'
    });

    const members = await db.select().from(schema.members);
    expect(members).toHaveLength(1);
    expect(members[0].userId).toBe(userId);
    expect(members[0].organizationId).toBe(result.orgId);
    expect(members[0].role).toBe('owner');
  });

  it('sets users.activeOrganizationId to the new tenant', async () => {
    const userId = crypto.randomUUID();
    await seedUser(userId, 'carol@example.com', 'Carol');

    const result = await service.createTenantForUser({
      userId,
      name: 'Carol',
      email: 'carol@example.com'
    });

    const [user] = await db.select().from(schema.users);
    expect(user.activeOrganizationId).toBe(result.orgId);
  });

  it('always uses usd currency (hardcoded)', async () => {
    const userId = crypto.randomUUID();
    await seedUser(userId, 'diego@example.com', 'Diego');

    const result = await service.createTenantForUser({
      userId,
      name: 'Diego',
      email: 'diego@example.com',
      acceptLanguage: 'pt-BR,pt;q=0.9'
    });

    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId));
    expect(sub.billingCurrency).toBe('usd');
    expect(result.billingCurrency).toBe('usd');
  });

  it('falls back to the email local-part when name is empty', async () => {
    const userId = crypto.randomUUID();
    await seedUser(userId, 'fallback@example.com', '');

    const result = await service.createTenantForUser({
      userId,
      name: '',
      email: 'fallback@example.com'
    });

    const [org] = await db.select().from(schema.organizations);
    expect(org.name).toBe('fallback');
    expect(result.slug.startsWith('fallback-')).toBe(true);
  });

  it('uses organizationName when provided (and trims it)', async () => {
    const userId = crypto.randomUUID();
    await seedUser(userId, 'owner@example.com', 'Owner Person');

    const result = await service.createTenantForUser({
      userId,
      name: 'Owner Person',
      email: 'owner@example.com',
      organizationName: '  Acme Inc.  '
    });

    const [org] = await db.select().from(schema.organizations);
    expect(org.name).toBe('Acme Inc.');
    expect(result.slug.startsWith('acme-inc-')).toBe(true);
  });

  it('falls back to params.name when organizationName is whitespace-only', async () => {
    const userId = crypto.randomUUID();
    await seedUser(userId, 'ws@example.com', 'Fallback User');

    const result = await service.createTenantForUser({
      userId,
      name: 'Fallback User',
      email: 'ws@example.com',
      organizationName: '   '
    });

    const [org] = await db.select().from(schema.organizations);
    expect(org.name).toBe('Fallback User');
    expect(result.slug.startsWith('fallback-user-')).toBe(true);
  });

  it('generates a unique api key per tenant', async () => {
    const userIdA = crypto.randomUUID();
    const userIdB = crypto.randomUUID();
    await seedUser(userIdA, 'a@example.com', 'A');
    await seedUser(userIdB, 'b@example.com', 'B');

    await service.createTenantForUser({
      userId: userIdA,
      name: 'A',
      email: 'a@example.com'
    });
    await service.createTenantForUser({
      userId: userIdB,
      name: 'B',
      email: 'b@example.com'
    });

    const orgs = await db.select().from(schema.organizations);
    expect(orgs).toHaveLength(2);
    expect(orgs[0].apiKey).not.toBe(orgs[1].apiKey);
  });

  it('is idempotent when called twice for the same user (user + session hooks)', async () => {
    const userId = crypto.randomUUID();
    await seedUser(userId, 'twice@example.com', 'Twice User');

    const first = await service.createTenantForUser({
      userId,
      name: 'Twice User',
      email: 'twice@example.com'
    });
    const second = await service.createTenantForUser({
      userId,
      name: 'Twice User',
      email: 'twice@example.com'
    });

    expect(second.orgId).toBe(first.orgId);
    expect(second.slug).toBe(first.slug);

    expect(await db.select().from(subscriptions)).toHaveLength(1);
    expect(await db.select().from(schema.organizations)).toHaveLength(1);
    expect(await db.select().from(schema.members)).toHaveLength(1);
  });
});
