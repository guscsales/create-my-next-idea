import { describe, expect, it } from 'vitest';
import { app } from '../../../index';

/**
 * Route-level tests for the enriched-session endpoint. These exercise the real
 * `app` via `app.handle` WITHOUT a session cookie, so no DB is required: the
 * handler resolves a null Better Auth session and short-circuits to `null`
 * before any enrichment read runs. The happy path (enrichment + stale-session
 * heal) lives in the integration suite.
 *
 * The critical assertion here is that `GET /api/session` is NOT swallowed by the
 * auth module's `/api/auth/*` catch-all — it returns our JSON `null`, a 200,
 * not a Better Auth 404.
 */
describe('GET /api/session (no cookie)', () => {
  it('returns 200 null when there is no session, and is not shadowed by /api/auth/*', async () => {
    const res = await app.handle(
      new Request('http://localhost/api/session', { method: 'GET' })
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toBeNull();
  });
});
