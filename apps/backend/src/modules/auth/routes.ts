// Import the env-free `cmni-config` subpath directly. The `@repo/config` barrel
// (`.`) evaluates a web-app-coupled `site` const that reads
// `env.NEXT_PUBLIC_WEBSITE_URL`, which the backend process does not define —
// importing the barrel here would crash at boot. Remove this note once config
// is fully decoupled from the web-app env.
import { cmniConfig } from '@repo/config/cmni-config';
import { Elysia } from 'elysia';
import { z } from 'zod';
import { auth } from './auth';
import { signupIntentService } from './signup-intent-service';

/**
 * Body contract for the signup form. Parsed manually (not via Elysia's `body`
 * schema) so a failure throws a `ZodError` and the global error handler returns
 * the FULL issues array as `{ error: [...] }` — matching the codebase
 * convention of always exposing `parsed.error.issues`.
 */
const signupBodySchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  organizationName: z.string().trim().min(2),
  locale: z.enum(['en', 'pt']).optional(),
  callbackURL: z.string().optional(),
  password: z.string().min(8).optional()
});

/**
 * Signup form endpoint (ported from `app/api/auth/signup/route.ts`). Thin: it
 * validates, guards against duplicate emails, captures the signup intent, then
 * hands off to Better Auth (email/password or magic link per `cmniConfig`).
 * Response shapes are preserved verbatim from the web-app route.
 */
export const signupRoutes = new Elysia().post(
  '/api/auth/signup',
  async ({ request, body, set }) => {
    const { email, name, organizationName, locale, callbackURL, password } =
      signupBodySchema.parse(body);

    if (await signupIntentService.emailExists(email)) {
      set.status = 409;
      return { error: { code: 'email_already_in_use' } };
    }

    await signupIntentService.captureIntent(
      email,
      organizationName,
      locale ?? null
    );

    if (cmniConfig.loginType === 'emailAndPassword' && password) {
      // Forward Better Auth's `Set-Cookie` so a successful signup auto-logs the
      // user in. The legacy web-app relied on the `nextCookies()` plugin to
      // bridge these cookies into Next.js' cookie store; on this Elysia server
      // there is no such bridge, so we must copy them onto the response
      // ourselves. `returnHeaders: true` surfaces the session `Set-Cookie`
      // header(s) alongside the normal JSON response.
      const { headers } = await auth.api.signUpEmail({
        body: { email, name, password, callbackURL: callbackURL ?? '/admin' },
        headers: request.headers,
        returnHeaders: true
      });
      const setCookies = headers.getSetCookie?.() ?? [];
      if (setCookies.length > 0) {
        set.headers['set-cookie'] = setCookies;
      }
      return { status: true };
    }

    // Magic-link signup only sends an email — no session is created until the
    // link is clicked, so there is no `Set-Cookie` to forward here.
    await auth.api.signInMagicLink({
      body: { email, name, callbackURL: callbackURL ?? '/admin' },
      headers: request.headers
    });
    return { status: true };
  },
  { parse: 'json' }
);
