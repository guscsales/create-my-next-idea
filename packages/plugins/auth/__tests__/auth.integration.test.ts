import { eq } from 'drizzle-orm';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

vi.mock('@/env', () => ({
  env: {
    DATABASE_URL: process.env.DATABASE_URL,
    BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
    BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
    BETTER_AUTH_ALLOWED_ORIGINS: process.env.BETTER_AUTH_ALLOWED_ORIGINS,
    NEXT_PUBLIC_WEBSITE_URL: process.env.NEXT_PUBLIC_WEBSITE_URL,
    ENCRYPTION_SECRET:
      process.env.ENCRYPTION_SECRET ?? 'test-encryption-secret-min-32-chars',
    RESEND_API_KEY: 'test-resend-key',
    RESEND_FROM_EMAIL: 'test@example.com'
  }
}));

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers()),
  cookies: () =>
    Promise.resolve({
      get: () => undefined,
      set: () => undefined,
      delete: () => undefined
    })
}));

const sentEmails: Array<{
  to: string | string[];
  subject: string;
  magicLinkUrl?: string;
}> = [];

vi.mock(
  '@/packages/plugins/email/templates/auth-templates/magic-link-email',
  () => ({
    default: (props: { magicLinkUrl: string }) => ({
      type: 'magic-link-email-stub',
      props
    })
  })
);

vi.mock('@/packages/plugins/email/send-email', () => ({
  sendEmail: vi.fn(
    async ({
      to,
      subject,
      react
    }: {
      to: string;
      subject: string;
      react: { props?: { magicLinkUrl?: string } };
    }) => {
      sentEmails.push({
        to,
        subject,
        magicLinkUrl: react?.props?.magicLinkUrl
      });
      return { data: { id: 'test-id' }, error: null };
    }
  )
}));

let auth: typeof import('../auth').auth;
let signupRoute: typeof import('@/app/api/auth/signup/route');
let db: typeof import('@/packages/plugins/database/primary/client').db;
let schema: typeof import('@/packages/plugins/database/primary/schema-map').schema;

beforeAll(async () => {
  const authMod = await import('../auth');
  auth = authMod.auth;
  signupRoute = await import('@/app/api/auth/signup/route');
  const dbMod = await import('@/packages/plugins/database/primary/client');
  db = dbMod.db;
  const schemaMod = await import(
    '@/packages/plugins/database/primary/schema-map'
  );
  schema = schemaMod.schema;
});

beforeEach(async () => {
  sentEmails.length = 0;
  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.sessions);
  await db.delete(schema.verifications).catch(() => {});
  await db.delete(schema.signupIntents).catch(() => {});
  await db.delete(schema.users);
});

afterAll(async () => {
  await db.delete(schema.metadata);
  await db.delete(schema.members);
  await db.delete(schema.organizations);
  await db.delete(schema.sessions);
  await db.delete(schema.verifications).catch(() => {});
  await db.delete(schema.signupIntents).catch(() => {});
  await db.delete(schema.users);
});

async function callSignupRoute(body: Record<string, unknown>) {
  const request = new Request('http://localhost/api/auth/signup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  }) as unknown as Parameters<typeof signupRoute.POST>[0];
  return signupRoute.POST(request);
}

async function followMagicLink(magicLinkUrl: string) {
  return auth.handler(
    new Request(magicLinkUrl, {
      method: 'GET',
      headers: { 'content-type': 'application/json' }
    })
  );
}

async function requestRawMagicLink(payload: {
  email: string;
  name: string;
  callbackURL?: string;
}) {
  const url = `${process.env.BETTER_AUTH_URL}/api/auth/sign-in/magic-link`;
  return auth.handler(
    new Request(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ callbackURL: '/admin', ...payload })
    })
  );
}

describe('signup route', () => {
  it('creates user, organization, and member when email is new', async () => {
    const email = `signup-${Date.now()}@example.com`;
    const resp = await callSignupRoute({
      email,
      name: 'New Owner',
      organizationName: 'My New Org'
    });
    expect(resp.status).toBe(200);
    expect(sentEmails).toHaveLength(1);

    const verifyResp = await followMagicLink(
      sentEmails[0].magicLinkUrl as string
    );
    expect([200, 302, 303]).toContain(verifyResp.status);

    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email));
    expect(user).toBeDefined();
    expect(user.name).toBe('New Owner');
    expect(user.activeOrganizationId).toBeTruthy();

    const intents = await db.select().from(schema.signupIntents);
    expect(intents).toHaveLength(0);

    const [org] = await db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.id, user.activeOrganizationId as string));
    expect(org.name).toBe('My New Org');
    expect(org.slug).toMatch(/^my-new-org-[a-z0-9]{6}$/);

    const [member] = await db
      .select()
      .from(schema.members)
      .where(eq(schema.members.userId, user.id));
    expect(member.role).toBe('owner');

    // Session must inherit activeOrganizationId from user (no "No active organization" UX)
    const sessions = await db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.userId, user.id));
    expect(sessions.length).toBeGreaterThan(0);
    expect(sessions[0].activeOrganizationId).toBe(user.activeOrganizationId);

    // Organization is on a 14-day trial by default (subscription is usable immediately)
    expect(org.plan).toBe('trial');
    expect(org.planStatus).toBe('active');
    expect(org.trialEndsAt).toBeInstanceOf(Date);
    expect(org.trialEndsAt!.getTime()).toBeGreaterThan(Date.now());
  });

  it('returns 409 and creates no user when email already exists', async () => {
    const email = `taken-${Date.now()}@example.com`;

    // Seed user as if they completed a prior signup
    await callSignupRoute({
      email,
      name: 'Original',
      organizationName: 'Original Org'
    });
    await followMagicLink(sentEmails[0].magicLinkUrl as string);

    const usersBefore = await db.select().from(schema.users);
    const orgsBefore = await db.select().from(schema.organizations);
    sentEmails.length = 0;

    const resp = await callSignupRoute({
      email,
      name: 'Imposter',
      organizationName: 'Imposter Org'
    });
    expect(resp.status).toBe(409);
    const body = (await resp.json()) as { error: { code: string } };
    expect(body.error.code).toBe('email_already_in_use');

    // No magic link sent, no new rows
    expect(sentEmails).toHaveLength(0);
    const usersAfter = await db.select().from(schema.users);
    const orgsAfter = await db.select().from(schema.organizations);
    expect(usersAfter).toHaveLength(usersBefore.length);
    expect(orgsAfter).toHaveLength(orgsBefore.length);

    // Pending intent must not linger
    const intents = await db.select().from(schema.signupIntents);
    expect(intents).toHaveLength(0);
  });

  it('returns 400 when organizationName is missing or too short', async () => {
    const resp = await callSignupRoute({
      email: 'short@example.com',
      name: 'Short',
      organizationName: 'A'
    });
    expect(resp.status).toBe(400);
    const body = (await resp.json()) as {
      error: Array<{ path: (string | number)[]; message: string }>;
    };
    expect(Array.isArray(body.error)).toBe(true);
    const paths = body.error.map((issue) => issue.path[0]);
    expect(paths).toContain('organizationName');
  });

  it('login via raw magic-link endpoint still works for existing users (no signup intent)', async () => {
    const email = `login-${Date.now()}@example.com`;

    // Provision the user via the signup route first
    await callSignupRoute({
      email,
      name: 'Existing',
      organizationName: 'Existing Org'
    });
    await followMagicLink(sentEmails[0].magicLinkUrl as string);
    sentEmails.length = 0;

    // Now exercise the login form's path: raw /sign-in/magic-link (no metadata)
    const resp = await requestRawMagicLink({
      email,
      name: 'Existing'
    });
    expect(resp.status).toBe(200);
    expect(sentEmails).toHaveLength(1);

    await followMagicLink(sentEmails[0].magicLinkUrl as string);

    const users = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email));
    expect(users).toHaveLength(1);

    const orgs = await db.select().from(schema.organizations);
    expect(orgs).toHaveLength(1);
    expect(orgs[0].name).toBe('Existing Org');
  });
});
