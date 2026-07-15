import { Elysia } from 'elysia';
import { auth } from '../auth/auth';
import { getSessionService } from './factory';

/**
 * Session module — the enriched-session read the web-app RSC guards consume.
 *
 * ROUTE PLACEMENT: `GET /api/session` sits OUTSIDE the `/api/auth/*` catch-all
 * that mounts Better Auth (see `../auth/index.ts`). Better Auth owns
 * `/api/auth/get-session`; this endpoint layers the legacy `bindSession`
 * enrichment on top (initials, resolved billing org, role) so the frontend-only
 * web-app doesn't need DB access. It is NOT shadowed by the Better Auth handler
 * because the path prefix differs.
 *
 * Returns the enriched session object, or an explicit JSON `null` (200) when
 * there is no session — mirroring `/api/auth/get-session`'s
 * null-body-on-no-session contract so the web-app `getSession` can treat both
 * the same way. Elysia serializes a bare `null` return to an EMPTY body (which
 * would make `res.json()` throw), so the no-session branch returns a hand-built
 * `application/json` response carrying the literal `null`.
 */
export const sessionRoutes = new Elysia().get(
  '/api/session',
  async ({ request }) => {
    const session = await auth.api.getSession({ headers: request.headers });
    const bound = await getSessionService().bindSession(session);
    if (!bound) {
      return new Response('null', {
        headers: { 'content-type': 'application/json' }
      });
    }
    return bound;
  }
);
