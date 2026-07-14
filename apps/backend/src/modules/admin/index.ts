import { Elysia } from 'elysia';
import { adminRoutes } from './routes';

/**
 * Admin module: first-run setup + onboard routes ported 1:1 from
 * `apps/web-app/app/api/admin/**`. `.use()`d in `src/index.ts`.
 */
export const adminModule = new Elysia({ name: 'admin-module' }).use(
  adminRoutes
);

export { getSetupService } from './factory';
