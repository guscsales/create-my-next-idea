import { cors } from '@elysiajs/cors';
import { createLoggerClient } from '@repo/logger';
import { Elysia } from 'elysia';
import { env } from '../env';
import { errorHandler } from './lib/error-handler';
import { adminModule } from './modules/admin';
import { authModule } from './modules/auth';
import { billingModule } from './modules/billing';
import { metadataModule } from './modules/metadata';
import { organizationsModule } from './modules/organizations';
import { sessionModule } from './modules/session';
import { usersModule } from './modules/users';

const logger = createLoggerClient('backend');

export const app = new Elysia()
  .use(cors({ origin: env.WEBSITE_URL, credentials: true }))
  .use(errorHandler)
  .use(authModule)
  .use(sessionModule)
  .use(usersModule)
  .use(organizationsModule)
  .use(metadataModule)
  .use(adminModule)
  .use(billingModule)
  .get('/health', () => ({ status: 'ok' }));

export type App = typeof app;

// Only bind a port when run as the entrypoint (`bun src/index.ts`). Under
// vitest (Node), `import.meta.main` is undefined, so importing `app` in tests
// never opens a socket. `import.meta.main` is Bun-specific; the cast keeps this
// module type-clean when the web-app imports `App` under its own (non-Bun)
// tsconfig via the Eden type-only dependency.
if ((import.meta as { main?: boolean }).main) {
  app.listen({ port: env.PORT, hostname: '0.0.0.0' });
  logger.info(`backend on :${env.PORT}`);
}
