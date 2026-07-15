import { db, schema } from '@repo/db';
import { sendEmail } from '@repo/email';
import MagicLinkEmail from '@repo/email/templates/auth-templates/magic-link-email';
import ResetPasswordEmail from '@repo/email/templates/auth-templates/reset-password-email';
import { createLoggerClient } from '@repo/logger';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin } from 'better-auth/plugins/admin';
import { magicLink } from 'better-auth/plugins/magic-link';
import { organization } from 'better-auth/plugins/organization';
import { env } from '../../../env';
import {
  getAutoTenantService,
  getOrganizationService
} from '../organizations/factory';
import { signupIntentService } from './signup-intent-service';

const authLogger = createLoggerClient('auth');

/**
 * Read `accept-language` from the Better Auth endpoint context. The context (and
 * its headers) may be null/undefined depending on where the hook fires;
 * `headers` is typed `HeadersInit`, so coerce to a `Headers` before reading.
 */
function _acceptLanguageFrom(
  context: { headers?: HeadersInit } | null | undefined
): string | null {
  const raw = context?.headers;
  if (!raw) return null;
  const headers = raw instanceof Headers ? raw : new Headers(raw);
  return headers.get('accept-language');
}

/**
 * Cookie prefix.
 *
 * Pinned to the pre-migration ROOT package name (`create-my-next-idea`) so
 * production session cookies survive the migration. Do NOT derive this from
 * `package.json` — the backend package is `@repo/backend`, and the legacy
 * web-app package is `@repo/web-app`; neither matches what real production
 * cookies were minted with before this migration. Changing this value
 * silently invalidates every existing session (and `@`/`/` chars are not
 * valid in cookie names anyway).
 */
const COOKIE_PREFIX = 'create-my-next-idea';

/**
 * Cross-subdomain cookie config. When `AUTH_PROVIDER_COOKIE_DOMAIN` is set (e.g.
 * `.example.com`), cookies are shared across the api + web subdomains and must
 * be `SameSite=None; Secure` to survive cross-site XHR. When unset (local dev,
 * same-origin), we leave Better Auth's secure same-site defaults in place.
 */
const crossSubDomainCookies = {
  enabled: !!env.AUTH_PROVIDER_COOKIE_DOMAIN,
  domain: env.AUTH_PROVIDER_COOKIE_DOMAIN
};

const defaultCookieAttributes = env.AUTH_PROVIDER_COOKIE_DOMAIN
  ? ({ sameSite: 'none', secure: true, partitioned: false } as const)
  : undefined;

export const auth = betterAuth({
  basePath: '/api/auth',
  baseURL: env.AUTH_PROVIDER_URL,
  secret: env.AUTH_PROVIDER_SECRET,
  trustedOrigins: env.AUTH_PROVIDER_ALLOWED_ORIGINS.split(',').map((s) =>
    s.trim()
  ),
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
    usePlural: true
  }),
  advanced: {
    cookiePrefix: COOKIE_PREFIX,
    crossSubDomainCookies,
    defaultCookieAttributes
  },
  emailAndPassword: {
    enabled: true,
    // Server-side password strength floor, preserved from the legacy config.
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: 'Reset your password',
        react: ResetPasswordEmail({ resetUrl: url, userName: user.name })
      });
    }
  },
  // `nextCookies()` from the legacy config is intentionally dropped: it exists
  // only to bridge Better Auth's server API calls into Next.js' `cookies()`
  // store (it dynamically imports `next/headers.js`). On this Elysia server
  // `auth.handler` already returns a standard `Response` with `Set-Cookie`
  // headers, so the plugin would be a no-op here.
  databaseHooks: {
    user: {
      create: {
        // Auto-create a tenant (org + owner membership + trial subscription)
        // for every new user. Restored from the legacy config — T9 dropped it
        // because it read `next/headers`; the accept-language now comes from
        // the Better Auth endpoint context. On failure: log + rethrow (legacy
        // behavior preserved).
        after: async (user, context) => {
          try {
            const acceptLanguage = _acceptLanguageFrom(context);
            const intent = await signupIntentService.consumeIntent(user.email);
            await getAutoTenantService().createTenantForUser({
              userId: user.id,
              name: user.name,
              email: user.email,
              acceptLanguage,
              organizationName: intent?.organizationName ?? null,
              signupLocale: intent?.locale ?? null
            });
          } catch (error) {
            authLogger.error('Failed to auto-create tenant for new user', {
              userId: user.id,
              email: user.email,
              error: error instanceof Error ? error.message : String(error)
            });
            throw error;
          }
        }
      }
    },
    session: {
      create: {
        // Backfill the session's `activeOrganizationId`. The fallback ORDER is
        // load-bearing (preserved verbatim from the legacy config):
        //   1. an id already present on the session → pass through,
        //   2. the user's stored `users.activeOrganizationId`,
        //   3. their first membership's organization,
        //   4. create a tenant as a last resort (log + swallow on failure).
        before: async (session, context) => {
          const activeOrganizationId = session.activeOrganizationId as
            | string
            | null
            | undefined;
          if (activeOrganizationId) return { data: session };

          const orgService = getOrganizationService();
          const user = await orgService.findUserForSessionBackfill(
            session.userId
          );

          if (user?.activeOrganizationId) {
            return {
              data: {
                ...session,
                activeOrganizationId: user.activeOrganizationId
              }
            };
          }

          const membership = await orgService.findFirstMembership(
            session.userId
          );
          if (membership) {
            return {
              data: {
                ...session,
                activeOrganizationId: membership.organizationId
              }
            };
          }

          if (user) {
            try {
              const acceptLanguage = _acceptLanguageFrom(context);
              const intent = await signupIntentService.consumeIntent(
                user.email
              );
              const result = await getAutoTenantService().createTenantForUser({
                userId: session.userId,
                name: user.name,
                email: user.email,
                acceptLanguage,
                organizationName: intent?.organizationName ?? null,
                signupLocale: intent?.locale ?? null
              });
              return {
                data: { ...session, activeOrganizationId: result.orgId }
              };
            } catch (error) {
              authLogger.error('Failed to back-fill tenant on session create', {
                userId: session.userId,
                error: error instanceof Error ? error.message : String(error)
              });
            }
          }

          return { data: session };
        }
        // CARRY-FORWARD (T15): web-app sets locale cookie post-login from
        // session data. The legacy `session.create.after` hook synced a locale
        // cookie via `getUserLocale` + web-app-only i18n helpers
        // (`getLocaleCookieKey` / `formatCookieValue` / `i18nConfig.cookieSettings`
        // from `apps/web-app/lib/i18n/config.ts`, which itself imports
        // `@/package.json`). Those are NOT trivially relocatable into a shared
        // package without dragging web-app deps, so this hook stays deferred —
        // the backend must not couple to web-app i18n.
      }
    }
  },
  plugins: [
    organization(),
    admin(),
    magicLink({
      expiresIn: 300,
      sendMagicLink: async ({ email, url }) => {
        await sendEmail({
          to: email,
          subject: 'Your sign-in link',
          react: MagicLinkEmail({ magicLinkUrl: url })
        });
      }
    })
  ],
  logger: {
    level: 'debug'
  }
});
