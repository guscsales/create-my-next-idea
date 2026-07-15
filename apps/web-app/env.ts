import { config } from 'dotenv';
import { z } from 'zod';

if (process.env.USE_DOTENV) {
  config({ path: '.env.local' });
}

const envSchema = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string(),
  BETTER_AUTH_URL: z.url(),
  BETTER_AUTH_ALLOWED_ORIGINS: z.string(),
  NEXT_PUBLIC_API_URL: z.url(),
  NEXT_PUBLIC_WEBSITE_URL: z.url(),
  RESEND_API_KEY: z.string(),
  RESEND_FROM_EMAIL: z.string(),
  INTERNAL_API_KEY: z.string(),
  TRIGGER_SECRET_KEY: z.string(),
  ENCRYPTION_SECRET: z
    .string()
    .min(32, 'Encryption secret must be at least 32 characters'),
  STRIPE_SECRET_KEY: z.string(),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string(),
  STRIPE_WEBHOOK_SECRET: z.string(),
  STRIPE_PRICE_STARTER: z.string().optional(),
  STRIPE_PRICE_PRO: z.string().optional(),
  ENABLE_TELEMETRY: z
    .preprocess((val) => val === 'true' || val === true, z.boolean())
    .optional()
    .default(false),
  MOCK_COUNTRY: z.string().optional()
});

const isBuilding = process.env.NEXT_PHASE === 'phase-production-build';

export const env = isBuilding
  ? (process.env as unknown as z.infer<typeof envSchema>)
  : envSchema.parse(process.env);
