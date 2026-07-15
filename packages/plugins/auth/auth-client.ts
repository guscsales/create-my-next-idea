// LEGACY: superseded by apps/web-app/lib/auth-client.ts (points at the Elysia
// backend via NEXT_PUBLIC_API_URL). Kept only so the still-present
// apps/web-app/app/api/** legacy routes keep resolving; deleted in T16.
import { adminClient, magicLinkClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const authClient = createAuthClient({
  plugins: [adminClient(), magicLinkClient()]
});
