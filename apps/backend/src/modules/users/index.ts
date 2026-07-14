import { Elysia } from 'elysia';
import { usersRoutes } from './routes';

/**
 * Users module: CRUD + organization membership + verification routes ported 1:1
 * from `apps/web-app/app/api/users/**`. `.use()`d in `src/index.ts`.
 */
export const usersModule = new Elysia({ name: 'users-module' }).use(
  usersRoutes
);

export { getUserService } from './factory';
