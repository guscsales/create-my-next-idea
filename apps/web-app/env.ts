import { config } from 'dotenv';
import { z } from 'zod';

if (process.env.USE_DOTENV) {
  config({ path: '.env.local' });
}

/**
 * Web-app environment. The frontend is a pure client of the backend: it holds
 * NO server secrets, NO database URL, and NO third-party server SDKs. Keep this
 * schema to public (`NEXT_PUBLIC_*`) values plus the handful of build/runtime
 * toggles the app itself reads. Document each variable here, not in the README.
 */
const envSchema = z.object({
  // Base URL of the backend API (Elysia). Everything the web-app does — the
  // Eden client, RSC auth guards, server-side fetches — targets this origin.
  // Dev: http://localhost:2609.
  NEXT_PUBLIC_API_URL: z.url(),
  // Public URL of this web-app itself. Used to build canonical / OG URLs in the
  // CMS. Dev: http://localhost:7879.
  NEXT_PUBLIC_WEBSITE_URL: z.url(),
  // Optional dev override: force a country code for geo / currency resolution
  // instead of deriving it from request headers. Leave unset in production.
  MOCK_COUNTRY: z.string().optional()
});

const isBuilding = process.env.NEXT_PHASE === 'phase-production-build';

export const env = isBuilding
  ? (process.env as unknown as z.infer<typeof envSchema>)
  : envSchema.parse(process.env);
