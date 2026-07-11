// LEGACY: superseded by apps/backend/src/modules/auth/auth.ts — deleted in T16.
// Kept in place (copied, not moved) because the web-app still imports it via
// @legacy (proxy.ts, app/api/auth/*, auth-service.ts, auth-guard.ts, etc.)
// until the Eden client cutover (T15) and legacy deletion (T16).
import { consumeSignupIntent } from '@legacy/factory/auth/signup-intent-service';
import { getUserLocale } from '@legacy/factory/metadata/services/user-metadata-service';
import { createTenantForUser } from '@legacy/factory/organizations/services/auto-tenant-service';
import { db, schema } from '@repo/db';
import { members, users } from '@repo/db/schemas';
import { sendEmail } from '@repo/email';
import MagicLinkEmail from '@repo/email/templates/auth-templates/magic-link-email';
import ResetPasswordEmail from '@repo/email/templates/auth-templates/reset-password-email';
import { createLoggerClient } from '@repo/logger';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { nextCookies } from 'better-auth/next-js';
import { admin } from 'better-auth/plugins/admin';
import { magicLink } from 'better-auth/plugins/magic-link';
import { organization } from 'better-auth/plugins/organization';
import { eq } from 'drizzle-orm';
import { cookies, headers } from 'next/headers';
import { env } from '@/env';
import { formatCookieValue, getLocaleCookieKey, i18nConfig } from '@/lib/i18n';

const authLogger = createLoggerClient('auth');

/**
 * Cookie prefix.
 *
 * Pinned to the pre-migration ROOT package name (`create-my-next-idea`)
 * instead of derived from `@/package.json`. Post-T7 (`refactor: move Next.js
 * app to apps/web-app`), `@/package.json` here resolves to
 * `apps/web-app/package.json` (name `@repo/web-app`), which would silently
 * change cookie names vs. what real production sessions were minted with
 * before that move. Pinning keeps these legacy web-app cookies aligned with
 * `apps/backend/src/modules/auth/auth.ts` until T16 deletes this file.
 */
const COOKIE_PREFIX = 'create-my-next-idea';

export const auth = betterAuth({
  basePath: '/api/auth',
  trustedOrigins: env.BETTER_AUTH_ALLOWED_ORIGINS.split(','),
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
    usePlural: true
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  advanced: {
    cookiePrefix: COOKIE_PREFIX
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          try {
            const headerList = await headers();
            const acceptLanguage = headerList.get('accept-language');
            const intent = await consumeSignupIntent(user.email);
            await createTenantForUser({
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
        before: async (session) => {
          if (session.activeOrganizationId) return { data: session };

          const [user] = await db
            .select({
              activeOrganizationId: users.activeOrganizationId,
              email: users.email,
              name: users.name
            })
            .from(users)
            .where(eq(users.id, session.userId))
            .limit(1);

          if (user?.activeOrganizationId) {
            return {
              data: {
                ...session,
                activeOrganizationId: user.activeOrganizationId
              }
            };
          }

          const memberships = await db
            .select({ organizationId: members.organizationId })
            .from(members)
            .where(eq(members.userId, session.userId))
            .limit(1);
          if (memberships[0]) {
            return {
              data: {
                ...session,
                activeOrganizationId: memberships[0].organizationId
              }
            };
          }

          if (user) {
            try {
              const headerList = await headers();
              const acceptLanguage = headerList.get('accept-language');
              const intent = await consumeSignupIntent(user.email);
              const result = await createTenantForUser({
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
        },
        after: async (session) => {
          try {
            const locale = await getUserLocale(session.userId);
            if (!locale) return;

            const cookieStore = await cookies();
            const cookieValue = formatCookieValue('manual', locale);
            cookieStore.set(
              getLocaleCookieKey('admin'),
              cookieValue,
              i18nConfig.cookieSettings
            );
            cookieStore.set(
              getLocaleCookieKey('www'),
              cookieValue,
              i18nConfig.cookieSettings
            );
          } catch (error) {
            authLogger.warn('Failed to sync locale cookie on session create', {
              userId: session.userId,
              error: error instanceof Error ? error.message : String(error)
            });
          }
        }
      }
    }
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: 'Reset your password',
        react: ResetPasswordEmail({ resetUrl: url, userName: user.name })
      });
    }
  },
  plugins: [
    nextCookies(),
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
