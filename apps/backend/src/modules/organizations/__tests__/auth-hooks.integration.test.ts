import { db, schema, subscriptions } from '@repo/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * End-to-end tests for the Better Auth `databaseHooks` restored in T11
 * (`../../auth/auth.ts`) exercised through the real mounted app:
 *   - `user.create.after` → auto-org creation on sign-up.
 *   - `session.create.before` → `activeOrganizationId` backfill (fallback order:
 *     stored user pref → first membership).
 */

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

/** Merge every Set-Cookie header into a single Cookie request header value. */
function cookieHeaderFrom(res: Response): string {
  const raw = res.headers.getSetCookie?.() ?? [];
  return raw.map((c) => c.split(';')[0]).join('; ');
}

beforeEach(async () => {
  app = (await import('../../../index')).app;
  await resetDb();
});

afterAll(resetDb);

describe('user.create.after — auto-org creation', () => {
  it('provisions org + owner membership + trial subscription and sets activeOrganizationId', async () => {
    const email = `hook-${Date.now()}@example.com`;

    const res = await app.handle(
      new Request('http://localhost/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email,
          name: 'Hook User',
          password: 'super-secret-123'
        })
      })
    );
    expect(res.status).toBe(200);

    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email));
    expect(user).toBeDefined();

    // Auto-created org, named after the user (no signup intent captured here).
    const [org] = await db
      .select()
      .from(schema.organizations)
      .where(eq(schema.organizations.id, user.activeOrganizationId!));
    expect(org).toBeDefined();
    expect(org.name).toBe('Hook User');
    expect(org.apiKey?.startsWith('cmni_')).toBe(true);

    const [member] = await db
      .select()
      .from(schema.members)
      .where(eq(schema.members.userId, user.id));
    expect(member.role).toBe('owner');
    expect(member.organizationId).toBe(org.id);

    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, user.id));
    expect(sub.plan).toBe('trial');
    expect(sub.planStatus).toBe('active');
  });
});

describe('session.create.before — activeOrganizationId backfill', () => {
  it('backfills a fresh session from the user stored preference', async () => {
    const email = `pref-${Date.now()}@example.com`;

    const signUp = await app.handle(
      new Request('http://localhost/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email,
          name: 'Pref User',
          password: 'super-secret-123'
        })
      })
    );
    const cookie = cookieHeaderFrom(signUp);

    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email));

    const sessionRes = await app.handle(
      new Request('http://localhost/api/auth/get-session', {
        method: 'GET',
        headers: { cookie }
      })
    );
    const body = (await sessionRes.json()) as {
      session: { activeOrganizationId: string | null };
    } | null;

    expect(body?.session.activeOrganizationId).toBe(user.activeOrganizationId);
    expect(body?.session.activeOrganizationId).not.toBeNull();
  });

  it('backfills a re-login session from the first membership when the user preference is cleared', async () => {
    const email = `member-${Date.now()}@example.com`;
    const password = 'super-secret-123';

    await app.handle(
      new Request('http://localhost/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, name: 'Member User', password })
      })
    );

    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email));
    const orgId = user.activeOrganizationId!;

    // Clear the stored preference so the before-hook must fall back to the
    // first membership (path 3), and drop existing sessions.
    await db
      .update(schema.users)
      .set({ activeOrganizationId: null })
      .where(eq(schema.users.id, user.id));
    await db.delete(schema.sessions).where(eq(schema.sessions.userId, user.id));

    const signIn = await app.handle(
      new Request('http://localhost/api/auth/sign-in/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email, password })
      })
    );
    expect(signIn.status).toBe(200);
    const cookie = cookieHeaderFrom(signIn);

    const sessionRes = await app.handle(
      new Request('http://localhost/api/auth/get-session', {
        method: 'GET',
        headers: { cookie }
      })
    );
    const body = (await sessionRes.json()) as {
      session: { activeOrganizationId: string | null };
    } | null;

    expect(body?.session.activeOrganizationId).toBe(orgId);
  });
});
