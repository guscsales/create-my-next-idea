import { db, schema, subscriptions } from '@repo/db';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Capture outbound emails instead of hitting Resend (signup triggers none here,
// but the auth module imports the email client at module load).
vi.mock('@repo/email', () => ({
  sendEmail: vi.fn(async () => ({ data: { id: 'test-id' }, error: null }))
}));

let app: typeof import('../../../index').app;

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
  app = (await import('../../../index')).app;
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

/** Signs up a fresh email/password user and returns their cookie + id. */
async function signUpAndGetCookie(): Promise<{
  cookie: string;
  email: string;
}> {
  const email = `session-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  const res = await app.handle(
    new Request('http://localhost/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        email,
        name: 'Ada Lovelace',
        password: 'super-secret-123'
      })
    })
  );
  expect(res.status).toBe(200);
  return { cookie: cookieHeaderFrom(res), email };
}

describe('GET /api/session (enriched)', () => {
  it('returns the enriched session: initials, billing organization, and role', async () => {
    const { cookie, email } = await signUpAndGetCookie();

    const res = await app.handle(
      new Request('http://localhost/api/session', {
        method: 'GET',
        headers: { cookie }
      })
    );

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      user: { email: string; initials: string; role?: string | null };
      organization: { id: string; plan: string; planStatus: string } | null;
      role: string;
    };

    // Computed initials (Ada Lovelace -> AL).
    expect(body.user.email).toBe(email);
    expect(body.user.initials).toBe('AL');

    // Role is a plain string (NOT a CASL ability — that must not be serialized).
    expect(body.role).toBe('user');
    expect(body).not.toHaveProperty('ability');

    // The auto-created tenant surfaces as a trial billing organization.
    expect(body.organization).not.toBeNull();
    expect(body.organization?.plan).toBe('trial');
    expect(body.organization?.planStatus).toBe('active');
  });

  it('heals a stale session by writing back the resolved activeOrganizationId', async () => {
    const { cookie } = await signUpAndGetCookie();

    // Simulate a stale session (created before the backfill hook landed). The
    // DB was reset in beforeEach, so the single freshly-created session is the
    // only row — null out its active org unconditionally.
    await db.update(schema.sessions).set({ activeOrganizationId: null });

    const res = await app.handle(
      new Request('http://localhost/api/session', {
        method: 'GET',
        headers: { cookie }
      })
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      organization: { id: string } | null;
    };
    expect(body.organization).not.toBeNull();

    // The heal UPDATE must have persisted the resolved org back onto the row.
    const [session] = await db.select().from(schema.sessions).limit(1);
    expect(session.activeOrganizationId).toBe(body.organization?.id);
  });

  it('returns JSON null (200) when no cookie is provided', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/session', { method: 'GET' })
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toBeNull();
  });
});
