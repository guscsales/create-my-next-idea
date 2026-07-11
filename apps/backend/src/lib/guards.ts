/**
 * Session + authorization guards for backend routes. Every protected route in
 * Tasks 10-14 consumes these via `({ request }) => requireSession(request.headers)`.
 *
 * The guards return the RAW Better Auth session (`{ user, session }`). Display
 * enrichment — `user.initials`, resolved `organization`, billing fields — stays
 * in the web-app (`packages/plugins/auth/auth-service.ts#bindSession`) because
 * it is a presentation concern, not an authorization one. If a ported route in
 * a later task needs a computed field, add it here deliberately at that point.
 */
import type { AppAction, AppSubject } from '@repo/contracts/authorization';
import { defineAbilitiesFor, UserRole } from '@repo/contracts/authorization';
import { auth } from '../modules/auth/auth';
import { ForbiddenError, UnauthorizedError } from './errors';

/**
 * Resolves the current session from the request headers. Throws
 * `UnauthorizedError` (mapped to 401 by the global error handler) when there is
 * no valid session.
 */
export async function requireSession(headers: Headers) {
  const session = await auth.api.getSession({ headers });
  if (!session) {
    throw new UnauthorizedError();
  }
  return session;
}

/**
 * Requires an authenticated session AND that the session's role is permitted to
 * perform `action` on `subject`. Throws `UnauthorizedError` (401) when there is
 * no session and `ForbiddenError` (403) when the role lacks the ability. A null
 * or unknown role falls back to `user`, matching the legacy web-app guard.
 */
export async function requireAbility(
  headers: Headers,
  action: AppAction,
  subject: AppSubject
) {
  const session = await requireSession(headers);
  const role = ((session.user.role as string | null | undefined) ??
    UserRole.USER) as UserRole;
  const ability = defineAbilitiesFor(role);

  if (!ability.can(action, subject)) {
    throw new ForbiddenError();
  }

  return session;
}
