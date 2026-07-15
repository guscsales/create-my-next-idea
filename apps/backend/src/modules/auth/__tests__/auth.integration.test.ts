import { db, schema, subscriptions } from '@repo/db';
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

// Capture outbound emails (magic links) instead of hitting Resend.
const sentEmails: Array<{
  to: string;
  subject: string;
  magicLinkUrl?: string;
}> = [];

vi.mock('@repo/email', () => ({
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

let app: typeof import('../../../index').app;

beforeAll(async () => {
  app = (await import('../../../index')).app;
});

async function resetDb() {
  await db.delete(schema.metadata).catch(() => {});
  await db.delete(schema.members).catch(() => {});
  await db.delete(subscriptions).catch(() => {});
  await db.delete(schema.organizations).catch(() => {});
  await db.delete(schema.sessions).catch(() => {});
  await db.delete(schema.accounts).catch(() => {});
  await db.delete(schema.verifications).catch(() => {});
  await db.delete(schema.signupIntents).catch(() => {});
  await db.delete(schema.users);
}

beforeEach(async () => {
  sentEmails.length = 0;
  await resetDb();
});

afterAll(async () => {
  await resetDb();
});

/** Merge every Set-Cookie header into a single Cookie request header value. */
function cookieHeaderFrom(res: Response): string {
  const raw = res.headers.getSetCookie?.() ?? [];
  return raw.map((c) => c.split(';')[0]).join('; ');
}

describe('Better Auth email sign-up + session (mounted handler)', () => {
  it('signs up via /api/auth/sign-up/email and reads the session back with the cookie', async () => {
    const email = `native-${Date.now()}@example.com`;

    const signUpRes = await app.handle(
      new Request('http://localhost/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email,
          name: 'Native User',
          password: 'super-secret-123'
        })
      })
    );
    expect(signUpRes.status).toBe(200);

    const cookie = cookieHeaderFrom(signUpRes);
    expect(cookie).not.toBe('');

    // The user row must exist.
    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email));
    expect(user).toBeDefined();
    expect(user.name).toBe('Native User');

    // Fetching the session with the returned cookie returns the same user.
    const sessionRes = await app.handle(
      new Request('http://localhost/api/auth/get-session', {
        method: 'GET',
        headers: { cookie }
      })
    );
    expect(sessionRes.status).toBe(200);
    const session = (await sessionRes.json()) as {
      user: { email: string };
    } | null;
    expect(session?.user.email).toBe(email);
  });

  it('returns null session when no cookie is provided', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/auth/get-session', { method: 'GET' })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toBeNull();
  });
});

describe('POST /api/auth/signup (custom form route)', () => {
  it('captures the signup intent and creates the user (email/password)', async () => {
    const email = `signup-${Date.now()}@example.com`;
    const res = await app.handle(
      new Request('http://localhost/api/auth/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email,
          name: 'Form User',
          organizationName: 'Acme Inc',
          password: 'super-secret-123'
        })
      })
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: true });

    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email));
    expect(user).toBeDefined();

    // T11 landed: the `user.create.after` hook now CONSUMES the captured intent
    // and provisions a tenant named after the intent's organization name.
    const [intent] = await db
      .select()
      .from(schema.signupIntents)
      .where(eq(schema.signupIntents.email, email));
    expect(intent).toBeUndefined();

    const [org] = await db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.name, 'Acme Inc'));
    expect(org).toBeDefined();

    const [member] = await db
      .select()
      .from(schema.members)
      .where(eq(schema.members.userId, user.id));
    expect(member?.role).toBe('owner');
    expect(member?.organizationId).toBe(org.id);

    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, user.id));
    expect(sub?.plan).toBe('trial');
    expect(sub?.planStatus).toBe('active');

    const [refreshedUser] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, user.id));
    expect(refreshedUser.activeOrganizationId).toBe(org.id);
  });

  it('forwards Better Auth Set-Cookie so email/password signup auto-logs-in', async () => {
    const email = `signup-cookie-${Date.now()}@example.com`;
    const res = await app.handle(
      new Request('http://localhost/api/auth/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email,
          name: 'Cookie User',
          organizationName: 'Acme Inc',
          password: 'super-secret-123'
        })
      })
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: true });

    // The response must carry the session cookie (auto-login).
    const cookie = cookieHeaderFrom(res);
    expect(cookie).not.toBe('');

    // And that cookie must resolve a real session for the new user.
    const sessionRes = await app.handle(
      new Request('http://localhost/api/auth/get-session', {
        method: 'GET',
        headers: { cookie }
      })
    );
    expect(sessionRes.status).toBe(200);
    const session = (await sessionRes.json()) as {
      user: { email: string };
    } | null;
    expect(session?.user.email).toBe(email);
  });

  it('returns 409 { error: { code: "email_already_in_use" } } for a duplicate email and creates no new user', async () => {
    const email = `dupe-${Date.now()}@example.com`;
    const body = {
      email,
      name: 'First',
      organizationName: 'Acme Inc',
      password: 'super-secret-123'
    };

    const first = await app.handle(
      new Request('http://localhost/api/auth/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body)
      })
    );
    expect(first.status).toBe(200);

    const usersBefore = await db.select().from(schema.users);

    const second = await app.handle(
      new Request('http://localhost/api/auth/signup', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...body, name: 'Imposter' })
      })
    );
    expect(second.status).toBe(409);
    expect(await second.json()).toEqual({
      error: { code: 'email_already_in_use' }
    });

    const usersAfter = await db.select().from(schema.users);
    expect(usersAfter).toHaveLength(usersBefore.length);
  });
});
