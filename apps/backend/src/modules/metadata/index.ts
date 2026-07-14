import { Elysia } from 'elysia';
import { metadataRoutes } from './routes';

/**
 * Metadata module: account (user-scoped) metadata + global (app-wide) metadata
 * routes ported 1:1 from `apps/web-app/app/api/account/metadata` and
 * `apps/web-app/app/api/global-metadata`. Both consume the shared
 * `MetadataRepository` via `AccountService` / `GlobalMetadataService`.
 * `.use()`d in `src/index.ts`.
 */
export const metadataModule = new Elysia({ name: 'metadata-module' }).use(
  metadataRoutes
);

export { getAccountService, getGlobalMetadataService } from './factory';
