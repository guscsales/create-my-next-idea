import { treaty } from '@elysiajs/eden';
import type { App } from '@repo/backend';

/**
 * Eden Treaty client — the typed HTTP surface for the Elysia backend.
 *
 * Typed end-to-end against the backend's exported `App` type (`@repo/backend` is
 * a TYPE-ONLY devDependency; `import type` erases at build time, so none of the
 * backend's runtime — Better Auth, Drizzle, Stripe — is pulled into the web-app
 * bundle). Route paths map to property chains: `api.api.organizations.get(...)`
 * hits `GET /api/organizations`.
 *
 * `credentials: 'include'` sends the cross-subdomain session cookie on every
 * request (the backend CORS layer allows credentials from the web origin).
 */
export const api = treaty<App>(process.env.NEXT_PUBLIC_API_URL!, {
  fetch: { credentials: 'include' }
});

/**
 * Extracts a throwable message from an Eden error result, preserving the legacy
 * hooks' `body.error` convention: a string `error` field is surfaced verbatim
 * (backend domain errors), anything else (Zod issue arrays, `{ code }` objects)
 * falls back to the provided i18n/message key.
 */
export function edenErrorMessage(
  error: { value?: unknown } | null | undefined,
  fallback: string
): string {
  const body = error?.value as { error?: unknown } | undefined;
  const message = body?.error;
  return typeof message === 'string' ? message : fallback;
}
