import { Elysia } from 'elysia';
import { z } from 'zod';
import { requireSession } from '../../lib/guards';
import { getAccountService, getGlobalMetadataService } from './factory';
import { LANGUAGE_CODES } from './languages';

/**
 * Metadata module routes — a 1:1 port of `apps/web-app/app/api/account/metadata`
 * and `apps/web-app/app/api/global-metadata`.
 *
 * Thin handlers: parse/validate the request with Zod (`schema.parse(body)` → a
 * failure throws `ZodError` → the global error handler returns the FULL issues
 * array as `{ error: [...] }`), then delegate to the services. The account
 * routes require a session (`requireSession` → 401 via the shared handler,
 * matching the legacy `getSession()` 401); the global-metadata routes are
 * unguarded, exactly as the legacy routes were.
 */
const updateAccountMetadataSchema = z.object({
  locale: z.enum(LANGUAGE_CODES)
});

/**
 * Global metadata accepts an arbitrary `entries` bag (values may be strings,
 * arrays, or nested objects — e.g. `authenticatedPaths`, `cmsSettings`). The
 * repository JSON-encodes non-strings on write. This is intentionally more
 * permissive than `@repo/contracts`' `upsertMetadataBodySchema` (string|null),
 * preserving the legacy route's behavior while still surfacing a full Zod issues
 * array when `entries` is missing or not an object.
 */
const upsertGlobalMetadataSchema = z.object({
  entries: z.record(z.string(), z.unknown())
});

export const metadataRoutes = new Elysia()
  .get('/api/account/metadata', async ({ request }) => {
    const session = await requireSession(request.headers);
    return getAccountService().getUserMetadata(session.user.id);
  })
  .put(
    '/api/account/metadata',
    async ({ request, body }) => {
      const session = await requireSession(request.headers);
      const parsed = updateAccountMetadataSchema.parse(body);

      await getAccountService().upsertUserLocale(
        session.user.id,
        parsed.locale
      );
      const updated = await getAccountService().getUserMetadata(
        session.user.id
      );

      // CARRY-FORWARD (T15): the web-app sets the locale cookie from this
      // response. The backend deliberately does NOT set the cookie here — the
      // legacy route imported web-app-only i18n helpers (`formatCookieValue`,
      // `getLocaleCookieKey`, `i18nConfig`) which must not leak into the
      // backend. Returning the resolved locale lets the web-app own the cookie
      // side effect post-migration.
      const locale = getAccountService().resolveUserLocale(updated);
      return { ...updated, locale };
    },
    { parse: 'json' }
  )
  .get('/api/global-metadata', () => {
    return getGlobalMetadataService().getDefaultGlobalMetadata();
  })
  .put(
    '/api/global-metadata',
    async ({ body }) => {
      const parsed = upsertGlobalMetadataSchema.parse(body);
      return getGlobalMetadataService().upsertGlobalMetadata(parsed.entries);
    },
    { parse: 'json' }
  );
