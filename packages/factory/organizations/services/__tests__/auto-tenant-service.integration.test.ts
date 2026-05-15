import { and, eq } from 'drizzle-orm';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { subscriptions } from '@/packages/plugins/database/primary/schemas/subscriptions';

vi.mock('@/env', () => ({
  env: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    NEXT_PUBLIC_WEBSITE_URL: process.env.NEXT_PUBLIC_WEBSITE_URL,
    ENCRYPTION_SECRET:
      process.env.ENCRYPTION_SECRET ?? 'test-encryption-secret-min-32-chars'
  }
}));

let createTenantForUser: typeof import('../auto-tenant-service').createTenantForUser;
let db: typeof import('@/packages/plugins/database/primary/client').db;
let schema: typeof import('@/packages/plugins/database/primary/schema-map').schema;

async function _getContentLanguages(
  orgId: string
): Promise<Array<{ isPrimary: boolean; languageCode: string }>> {
  const [row] = await db
    .select()
    .from(schema.metadata)
    .where(
      and(
        eq(schema.metadata.relationId, orgId),
        eq(schema.metadata.key, 'contentLanguages')
      )
    );
  return JSON.parse((row?.value ?? '[]') as string);
}

async function _seedUser(id: string, email: string, name: string) {
  await db.insert(schema.users).values({
    id,
    name,
    email,
    emailVerified: false,
    active: true
  });
}

beforeAll(async () => {
  const service = await import('../auto-tenant-service');
  createTenantForUser = service.createTenantForUser;

  const dbMod = await import('@/packages/plugins/database/primary/client');
  db = dbMod.db;

  const schemaMod = await import(
    '@/packages/plugins/database/primary/schema-map'
  );
  schema = schemaMod.schema;
});

beforeEach(async () => {
  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(subscriptions);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
});

afterAll(async () => {
  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(subscriptions);
  await db.delete(schema.organizations);
  await db.delete(schema.users);
});

describe('createTenantForUser', () => {
  it('creates subscription row with trial plan, active status, 14d trial', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'alice@example.com', 'Alice Doe');

    const before = Date.now();
    const result = await createTenantForUser({
      userId,
      name: 'Alice Doe',
      email: 'alice@example.com',
      acceptLanguage: 'en-US'
    });
    const after = Date.now();

    const [org] = await db.select().from(schema.organizations);
    expect(org).toBeDefined();
    expect(org.id).toBe(result.orgId);
    expect(org.name).toBe('Alice Doe');

    const [billingSub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId));
    expect(billingSub).toBeDefined();
    expect(billingSub!.plan).toBe('trial');
    expect(billingSub!.planStatus).toBe('active');
    expect(billingSub!.trialEndsAt).toBeInstanceOf(Date);
    const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
    const trialMs = billingSub!.trialEndsAt!.getTime();
    expect(trialMs).toBeGreaterThanOrEqual(before + fourteenDaysMs - 1000);
    expect(trialMs).toBeLessThanOrEqual(after + fourteenDaysMs + 1000);
  });

  it('inserts a member row with role=owner', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'bob@example.com', 'Bob Smith');

    const result = await createTenantForUser({
      userId,
      name: 'Bob Smith',
      email: 'bob@example.com',
      acceptLanguage: 'en'
    });

    const members = await db.select().from(schema.members);
    expect(members).toHaveLength(1);
    expect(members[0].userId).toBe(userId);
    expect(members[0].organizationId).toBe(result.orgId);
    expect(members[0].role).toBe('owner');
  });

  it('sets users.activeOrganizationId to the new tenant', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'carol@example.com', 'Carol');

    const result = await createTenantForUser({
      userId,
      name: 'Carol',
      email: 'carol@example.com',
      acceptLanguage: null
    });

    const [user] = await db.select().from(schema.users);
    expect(user.activeOrganizationId).toBe(result.orgId);
  });

  it('always uses usd currency on subscription (billingCurrency is hardcoded)', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'diego@example.com', 'Diego');

    const result = await createTenantForUser({
      userId,
      name: 'Diego',
      email: 'diego@example.com',
      acceptLanguage: 'pt-BR,pt;q=0.9'
    });

    const [billingSub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId));
    expect(billingSub!.billingCurrency).toBe('usd');
    expect(result.billingCurrency).toBe('usd');
  });

  it('falls back to email local-part when name is empty', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'fallback@example.com', '');

    const result = await createTenantForUser({
      userId,
      name: '',
      email: 'fallback@example.com',
      acceptLanguage: null
    });

    const [org] = await db.select().from(schema.organizations);
    expect(org.name).toBe('fallback');
    expect(result.slug.startsWith('fallback-')).toBe(true);
  });

  it('uses organizationName when provided', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'owner@example.com', 'Owner Person');

    const result = await createTenantForUser({
      userId,
      name: 'Owner Person',
      email: 'owner@example.com',
      acceptLanguage: null,
      organizationName: 'Acme Inc.'
    });

    const [org] = await db.select().from(schema.organizations);
    expect(org.name).toBe('Acme Inc.');
    expect(result.slug.startsWith('acme-inc-')).toBe(true);

    const [user] = await db.select().from(schema.users);
    expect(user.activeOrganizationId).toBe(result.orgId);

    const [member] = await db.select().from(schema.members);
    expect(member.role).toBe('owner');
  });

  it('trims whitespace from organizationName', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'trim@example.com', 'Trim User');

    const result = await createTenantForUser({
      userId,
      name: 'Trim User',
      email: 'trim@example.com',
      acceptLanguage: null,
      organizationName: '  My Org  '
    });

    const [org] = await db.select().from(schema.organizations);
    expect(org.name).toBe('My Org');
    expect(result.slug.startsWith('my-org-')).toBe(true);
  });

  it('falls back to params.name when organizationName is whitespace-only', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'fallback-ws@example.com', 'Fallback User');

    const result = await createTenantForUser({
      userId,
      name: 'Fallback User',
      email: 'fallback-ws@example.com',
      acceptLanguage: null,
      organizationName: '   '
    });

    const [org] = await db.select().from(schema.organizations);
    expect(org.name).toBe('Fallback User');
    expect(result.slug.startsWith('fallback-user-')).toBe(true);
  });

  it('uses signupLocale=pt to set contentLanguages to pt-br (wins over acceptLanguage)', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'pt@example.com', 'PT User');

    const result = await createTenantForUser({
      userId,
      name: 'PT User',
      email: 'pt@example.com',
      acceptLanguage: 'en-US,en;q=0.9',
      signupLocale: 'pt'
    });

    const langs = await _getContentLanguages(result.orgId);
    expect(langs).toEqual([{ isPrimary: true, languageCode: 'pt-br' }]);
  });

  it('uses signupLocale=en to set contentLanguages to en-us (wins over acceptLanguage)', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'en@example.com', 'EN User');

    const result = await createTenantForUser({
      userId,
      name: 'EN User',
      email: 'en@example.com',
      acceptLanguage: 'pt-BR,pt;q=0.9',
      signupLocale: 'en'
    });

    const langs = await _getContentLanguages(result.orgId);
    expect(langs).toEqual([{ isPrimary: true, languageCode: 'en-us' }]);
  });

  it('falls back to acceptLanguage when signupLocale is not provided', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'fallback-lang@example.com', 'Fallback Lang');

    const result = await createTenantForUser({
      userId,
      name: 'Fallback Lang',
      email: 'fallback-lang@example.com',
      acceptLanguage: 'pt-BR,pt;q=0.9'
    });

    const langs = await _getContentLanguages(result.orgId);
    expect(langs).toEqual([{ isPrimary: true, languageCode: 'pt-br' }]);
  });

  it('generates a unique api key per tenant', async () => {
    const userIdA = crypto.randomUUID();
    const userIdB = crypto.randomUUID();
    await _seedUser(userIdA, 'a@example.com', 'A');
    await _seedUser(userIdB, 'b@example.com', 'B');

    await createTenantForUser({
      userId: userIdA,
      name: 'A',
      email: 'a@example.com',
      acceptLanguage: null
    });
    await createTenantForUser({
      userId: userIdB,
      name: 'B',
      email: 'b@example.com',
      acceptLanguage: null
    });

    const orgs = await db.select().from(schema.organizations);
    expect(orgs).toHaveLength(2);
    expect(orgs[0].apiKey).toBeDefined();
    expect(orgs[1].apiKey).toBeDefined();
    expect(orgs[0].apiKey).not.toBe(orgs[1].apiKey);
  });

  it('is idempotent when called twice for the same user (user + session hooks)', async () => {
    const userId = crypto.randomUUID();
    await _seedUser(userId, 'twice@example.com', 'Twice User');

    const first = await createTenantForUser({
      userId,
      name: 'Twice User',
      email: 'twice@example.com',
      acceptLanguage: 'en-US'
    });
    const second = await createTenantForUser({
      userId,
      name: 'Twice User',
      email: 'twice@example.com',
      acceptLanguage: 'en-US'
    });

    expect(second.orgId).toBe(first.orgId);
    expect(second.slug).toBe(first.slug);

    const subs = await db.select().from(subscriptions);
    const orgs = await db.select().from(schema.organizations);
    const members = await db.select().from(schema.members);
    expect(subs).toHaveLength(1);
    expect(orgs).toHaveLength(1);
    expect(members).toHaveLength(1);
  });
});
