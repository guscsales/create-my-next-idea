import { Elysia } from 'elysia';
import { organizationsRoutes } from './routes';

/**
 * Organizations module: CRUD + paginated list + membership + metadata +
 * api-key regeneration routes ported 1:1 from
 * `apps/web-app/app/api/organizations/**`. `.use()`d in `src/index.ts`.
 */
export const organizationsModule = new Elysia({
  name: 'organizations-module'
}).use(organizationsRoutes);

export { getAutoTenantService, getOrganizationService } from './factory';
