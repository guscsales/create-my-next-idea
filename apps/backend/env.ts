import { config } from 'dotenv';
import { z } from 'zod';

if (process.env.USE_DOTENV) {
  config({ path: '.env.local' });
}

/**
 * Backend environment. Parsed & validated at import time — the process crashes
 * on boot if a required variable is missing or malformed. This schema is the
 * single source of truth for backend config: document every variable here with
 * a comment rather than in the README.
 */
const envSchema = z.object({
  // Postgres connection string for the primary database (Drizzle client).
  DATABASE_URL: z.url(),

  // --- Auth provider (currently Better Auth) ---
  // Secret used to sign & encrypt sessions and tokens. Use a long random value
  // (>= 32 chars) in production. Generate with `openssl rand -hex 32`.
  AUTH_PROVIDER_SECRET: z.string(),
  // Public base URL of the auth server (this backend). The auth provider builds
  // callback / verification URLs from it. Dev: http://localhost:2609.
  AUTH_PROVIDER_URL: z.url(),
  // Comma-separated list of origins allowed to call auth endpoints with
  // credentials (trusted-origin / CSRF check). Dev: the web-app + backend URLs.
  // e.g. `http://localhost:7879,http://localhost:2609`
  AUTH_PROVIDER_ALLOWED_ORIGINS: z.string(),
  // Parent domain for cross-subdomain session cookies, so a cookie set by
  // `api.example.com` is readable by `app.example.com`. Leave UNSET for
  // localhost dev (cookies stay host-only). When set, the auth provider also
  // switches cookies to SameSite=None; Secure.
  // e.g. `.example.com`
  AUTH_PROVIDER_COOKIE_DOMAIN: z.string().optional(),

  // --- Payment provider (currently Stripe) ---
  // Server-side secret key. Never exposed to the browser.
  PAYMENT_PROVIDER_SECRET_KEY: z.string(),
  // Signing secret used to verify incoming webhook payloads.
  PAYMENT_PROVIDER_WEBHOOK_SECRET: z.string(),
  // Price IDs for the paid plans. Optional — billing boots without them; they
  // are only required to exercise checkout for that plan.
  PAYMENT_PROVIDER_PRICE_STARTER: z.string().optional(),
  PAYMENT_PROVIDER_PRICE_PRO: z.string().optional(),

  // --- Email provider (currently Resend) ---
  // API key for sending transactional / billing email.
  EMAIL_PROVIDER_API_KEY: z.string(),
  // Verified "from" address for outbound email.
  // e.g. `Example <example@example.com>`
  EMAIL_PROVIDER_FROM_EMAIL: z.string(),

  // --- Background-jobs provider (currently Trigger.dev) ---
  // Secret key for dispatching & running background tasks. The provider SDK is
  // configured with this value in `src/lib/trigger.ts`. (The `trigger` CLI —
  // deploy / dev — reads its own `TRIGGER_SECRET_KEY` from the shell env.)
  JOBS_QUEUE_PROVIDER_SECRET_KEY: z.string(),

  // AES-256-GCM key for encrypting stored third-party credentials. Exactly 64
  // hex chars (32 bytes). Generate with `openssl rand -hex 32`.
  ENCRYPTION_SECRET: z
    .string()
    .min(32, 'Encryption secret must be at least 32 characters'),

  // Shared secret guarding internal-only backend endpoints.
  // Generate with `openssl rand -hex 32`.
  INTERNAL_API_KEY: z.string(),
  // Public URL of the FRONTEND web-app (not this backend). Used for the CORS
  // allow-origin, payment redirect URLs, and links inside outbound emails.
  // Dev: http://localhost:7879.
  WEBSITE_URL: z.url(),
  // Port the backend listens on. Defaults to 80 (Vercel Container Images).
  PORT: z.coerce.number().default(80)
});

export const env = envSchema.parse(process.env);
