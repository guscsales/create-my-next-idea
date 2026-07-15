import {
  createOrganizationBodySchema,
  updateOrganizationBodySchema,
  upsertMetadataBodySchema
} from '@repo/contracts';
import { Elysia } from 'elysia';
import { NotFoundError, UnauthorizedError } from '../../lib/errors';
import { requireSession } from '../../lib/guards';
import { auth } from '../auth/auth';
import { getOrganizationService } from './factory';
import type {
  OrganizationSortField,
  SortDirection
} from './organization-service';

/**
 * Organizations module routes — a 1:1 port of
 * `apps/web-app/app/api/organizations/**`.
 *
 * Thin handlers: parse/validate the request with `@repo/contracts` Zod schemas
 * (`schema.parse(body)` → a failure throws `ZodError` → the global error handler
 * returns the FULL issues array as `{ error: [...] }`), then delegate to
 * `OrganizationService`. Domain errors thrown by the service (`ConflictError` →
 * 409, `NotFoundError` → 404) are mapped by the global handler.
 *
 * Auth mirrors the legacy `requireAuth` / `requireSession` helpers:
 * - `_requireOrgAuth` accepts EITHER a valid session OR a matching `x-api-key`
 *   header (read routes: GET `/:id`, GET `/:id/limits`).
 * - `requireSession` (session-only) guards the api-key regeneration route.
 * Both surface `UnauthorizedError` → 401 through the global handler.
 *
 * CREDENTIALS-VS-INTEGRATIONS: GET `/:id` strips the private `apiKey` before
 * responding and returns only the organization row + its metadata bag. No secret
 * key is ever shaped into a response (see the "Credentials vs Integrations"
 * contract).
 */

/** Session OR matching x-api-key. Throws `UnauthorizedError` (401) otherwise. */
async function _requireOrgAuth(request: Request, id: string): Promise<void> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (session) return;

  const apiKey = request.headers.get('x-api-key');
  if (apiKey) {
    const org = await getOrganizationService().getOrganizationByApiKey(apiKey);
    if (org && org.id === id) return;
  }

  throw new UnauthorizedError();
}

export const organizationsRoutes = new Elysia()
  .get('/api/organizations', ({ query }) => {
    if (query.all === 'true') {
      return getOrganizationService().listAllOrganizations();
    }

    const page = Number(query.page ?? 1);
    const pageSize = Number(query.pageSize ?? 20);
    const sortBy = (query.sortBy ?? 'name') as OrganizationSortField;
    const sortDirection = (query.sortDirection ?? 'asc') as SortDirection;
    const search = query.search ?? undefined;

    return getOrganizationService().listOrganizations({
      page,
      pageSize,
      sortBy,
      sortDirection,
      search
    });
  })
  .post(
    '/api/organizations',
    async ({ body, set }) => {
      const parsed = createOrganizationBodySchema.parse(body);
      const organization =
        await getOrganizationService().createOrganization(parsed);
      set.status = 201;
      return organization;
    },
    { parse: 'json' }
  )
  .get('/api/organizations/:id', async ({ params, request }) => {
    await _requireOrgAuth(request, params.id);

    const service = getOrganizationService();
    const [organization, metadata] = await Promise.all([
      service.getOrganizationById(params.id),
      service.getOrganizationMetadata(params.id)
    ]);

    if (!organization) {
      throw new NotFoundError('Organization not found');
    }

    // Strip the private api key — never returned by the public GET endpoint.
    const { apiKey: _apiKey, ...orgData } = organization;

    return { ...orgData, metadata };
  })
  .put(
    '/api/organizations/:id',
    async ({ params, body }) => {
      const parsed = updateOrganizationBodySchema.parse(body);
      return getOrganizationService().updateOrganization(params.id, parsed);
    },
    { parse: 'json' }
  )
  .delete('/api/organizations/:id', async ({ params }) => {
    await getOrganizationService().deleteOrganization(params.id);
    return new Response(null, { status: 204 });
  })
  .get('/api/organizations/:id/limits', async ({ params, request }) => {
    await _requireOrgAuth(request, params.id);
    return {};
  })
  .get('/api/organizations/:id/public-key', async ({ params, request }) => {
    await requireSession(request.headers);
    const organization = await getOrganizationService().getOrganizationById(
      params.id
    );
    if (!organization) {
      throw new NotFoundError('Organization not found');
    }
    return { apiKey: organization.apiKey ?? '' };
  })
  .post('/api/organizations/:id/public-key', async ({ params, request }) => {
    await requireSession(request.headers);
    return getOrganizationService().regenerateApiKey(params.id);
  })
  .get('/api/organizations/:id/users', ({ params }) => {
    return getOrganizationService().listOrganizationMembers(params.id);
  })
  .get('/api/organizations/:id/metadata', ({ params }) => {
    return getOrganizationService().getOrganizationMetadata(params.id);
  })
  .put(
    '/api/organizations/:id/metadata',
    async ({ params, body }) => {
      const parsed = upsertMetadataBodySchema.parse(body);
      return getOrganizationService().upsertOrganizationMetadata(
        params.id,
        parsed.entries
      );
    },
    { parse: 'json' }
  );
