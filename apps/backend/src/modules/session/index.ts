import { Elysia } from 'elysia';
import { sessionRoutes } from './routes';

/**
 * Session module: the enriched-session endpoint (`GET /api/session`) the web-app
 * RSC guards call. Kept as its own module so it registers as a distinct static
 * route — never swallowed by the auth module's `/api/auth/*` catch-all.
 */
export const sessionModule = new Elysia({ name: 'session-module' }).use(
  sessionRoutes
);
