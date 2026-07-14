import {
  createUserBodySchema,
  setUserActiveBodySchema,
  setUserActiveOrganizationBodySchema,
  syncUserOrganizationsBodySchema,
  updateUserBodySchema
} from '@repo/contracts';
import { Elysia } from 'elysia';
import { ForbiddenError } from '../../lib/errors';
import { auth } from '../auth/auth';
import { getUserService } from './factory';
import type { SortDirection, UserSortField } from './user-service';

/**
 * Users module routes — a 1:1 port of `apps/web-app/app/api/users/**`.
 *
 * Thin handlers: parse/validate the request with `@repo/contracts` Zod schemas
 * (`schema.parse(body)` so a failure throws a `ZodError` → the global error
 * handler returns the FULL issues array as `{ error: [...] }`), then delegate to
 * `UserService`. Domain errors thrown by the service (`ConflictError` → 409,
 * `NotFoundError` → 404) are mapped by the global handler.
 *
 * Guards mirror the legacy routes exactly: only DELETE and PUT `/active` do a
 * self-check (they read the OPTIONAL session and 403 when acting on yourself —
 * no session means no 403, matching the legacy `getSession()` behavior). Every
 * other route is unguarded.
 */
export const usersRoutes = new Elysia()
  .get('/api/users', ({ query }) => {
    const page = Number(query.page ?? 1);
    const pageSize = Number(query.pageSize ?? 20);
    const sortBy = (query.sortBy ?? 'name') as UserSortField;
    const sortDirection = (query.sortDirection ?? 'asc') as SortDirection;
    const search = query.search ?? undefined;
    const organizationId = query.organizationId ?? undefined;

    return getUserService().listUsers({
      page,
      pageSize,
      sortBy,
      sortDirection,
      search,
      organizationId
    });
  })
  .post(
    '/api/users',
    async ({ body, set }) => {
      const parsed = createUserBodySchema.parse(body);
      const user = await getUserService().createUser(parsed);
      set.status = 201;
      return user;
    },
    { parse: 'json' }
  )
  .put(
    '/api/users/:id',
    async ({ params, body }) => {
      const parsed = updateUserBodySchema.parse(body);
      return getUserService().updateUser(params.id, parsed);
    },
    { parse: 'json' }
  )
  .delete('/api/users/:id', async ({ params, request }) => {
    const session = await auth.api.getSession({ headers: request.headers });
    if (session && session.user.id === params.id) {
      throw new ForbiddenError('You cannot delete your own user');
    }

    await getUserService().deleteUser(params.id);
    return new Response(null, { status: 204 });
  })
  .get('/api/users/:id/organizations', ({ params }) => {
    return getUserService().listUserOrganizations(params.id);
  })
  .put(
    '/api/users/:id/organizations',
    async ({ params, body }) => {
      const parsed = syncUserOrganizationsBodySchema.parse(body);
      return getUserService().syncUserOrganizations(
        params.id,
        parsed.organizationIds
      );
    },
    { parse: 'json' }
  )
  .put(
    '/api/users/:id/active-organization',
    async ({ params, body }) => {
      const parsed = setUserActiveOrganizationBodySchema.parse(body);
      await getUserService().setActiveOrganization(
        params.id,
        parsed.organizationId
      );
      return new Response(null, { status: 204 });
    },
    { parse: 'json' }
  )
  .put(
    '/api/users/:id/active',
    async ({ params, body, request }) => {
      const session = await auth.api.getSession({ headers: request.headers });
      if (session && session.user.id === params.id) {
        throw new ForbiddenError('You cannot deactivate your own user');
      }

      const parsed = setUserActiveBodySchema.parse(body);
      return getUserService().setActive(params.id, parsed.active);
    },
    { parse: 'json' }
  )
  .post('/api/users/:id/resend-verification', async ({ params, set }) => {
    const { email, emailVerified } = await getUserService().resendVerification(
      params.id
    );

    if (emailVerified) {
      set.status = 400;
      return { error: 'Email is already verified' };
    }

    await auth.api.sendVerificationEmail({ body: { email } });
    return { success: true };
  });
