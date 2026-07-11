import { Elysia } from 'elysia';
import { auth } from './auth';
import { signupRoutes } from './routes';

/**
 * Auth module: the custom signup form route plus Better Auth's native handler.
 *
 * Mounting mechanism — we use `.all('/api/auth/*', ...)` instead of
 * `.mount('/api/auth', auth.handler)`. Elysia's `.mount(path, handler)` STRIPS
 * the mount prefix before invoking the handler (verified in elysia@1.4.29
 * `dist/index.js`: the mounted request URL is `path.slice(prefixLength)`), so
 * Better Auth — whose `basePath` is `/api/auth` — would receive `/sign-up/email`
 * and fail to match its own routes. `.all('/api/auth/*')` forwards the request
 * UNCHANGED (full `/api/auth/...` path), which is what Better Auth expects.
 *
 * The custom `/api/auth/signup` route is a more specific static path than the
 * `/api/auth/*` wildcard, so Elysia's router matches it first; every other
 * `/api/auth/*` request falls through to `auth.handler`.
 */
export const authModule = new Elysia({ name: 'auth-module' })
  .use(signupRoutes)
  .all('/api/auth/*', ({ request }) => auth.handler(request));

export { auth } from './auth';
