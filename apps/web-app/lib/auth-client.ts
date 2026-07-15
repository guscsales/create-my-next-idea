import { adminClient, magicLinkClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

/**
 * Better Auth client — copied from `packages/plugins/auth/auth-client.ts` and
 * pointed at the Elysia backend via `NEXT_PUBLIC_API_URL`. All auth calls
 * (sign-in, magic-link, password reset) now go to the backend's
 * `/api/auth/*` handler across the api subdomain; `credentials` are included by
 * Better Auth's fetch layer so the cross-subdomain session cookie round-trips.
 */
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  plugins: [adminClient(), magicLinkClient()]
});
