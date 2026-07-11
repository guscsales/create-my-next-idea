import { db, schema } from '@repo/db';
import { sendEmail } from '@repo/email';
import MagicLinkEmail from '@repo/email/templates/auth-templates/magic-link-email';
import ResetPasswordEmail from '@repo/email/templates/auth-templates/reset-password-email';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin } from 'better-auth/plugins/admin';
import { magicLink } from 'better-auth/plugins/magic-link';
import { organization } from 'better-auth/plugins/organization';
import { env } from '../../../env';

/**
 * Cookie prefix.
 *
 * The legacy web-app auth (`packages/plugins/auth/auth.ts`) derives this from
 * its package name (`@/package.json` → `@repo/web-app`). We hardcode the SAME
 * value here so the session/CSRF cookie names the backend mints are identical
 * to the ones the still-running web-app auth issues. That keeps browser
 * sessions valid across the T15 cutover (when the web-app stops hosting Better
 * Auth and starts calling this backend). Do NOT change this to `@repo/backend`
 * or every existing session silently invalidates.
 */
const COOKIE_PREFIX = '@repo/web-app';

/**
 * Cross-subdomain cookie config. When `COOKIE_DOMAIN` is set (e.g.
 * `.example.com`), cookies are shared across the api + web subdomains and must
 * be `SameSite=None; Secure` to survive cross-site XHR. When unset (local dev,
 * same-origin), we leave Better Auth's secure same-site defaults in place.
 */
const crossSubDomainCookies = {
  enabled: !!env.COOKIE_DOMAIN,
  domain: env.COOKIE_DOMAIN
};

const defaultCookieAttributes = env.COOKIE_DOMAIN
  ? ({ sameSite: 'none', secure: true, partitioned: false } as const)
  : undefined;

export const auth = betterAuth({
  basePath: '/api/auth',
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: env.BETTER_AUTH_ALLOWED_ORIGINS.split(','),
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
  //
  // The tenant-creation + locale-cookie `databaseHooks` from the legacy config
  // are NOT ported yet: they depend on `auto-tenant-service` (T11),
  // `user-metadata-service` (T12) and Next-only `next/headers`/`@/lib/i18n`.
  // They will be re-added as those modules migrate into the backend.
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
