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
  STRIPE_SECRET_KEY: z.string(),
  STRIPE_WEBHOOK_SECRET: z.string(),
  STRIPE_PRICE_STARTER: z.string().optional(),
  STRIPE_PRICE_PRO: z.string().optional(),
  RESEND_API_KEY: z.string(),
  RESEND_FROM_EMAIL: z.string(),
  TRIGGER_SECRET_KEY: z.string(),
  ENCRYPTION_SECRET: z
    .string()
    .min(32, 'Encryption secret must be at least 32 characters'),
  INTERNAL_API_KEY: z.string(),
  WEBSITE_URL: z.url(),
  COOKIE_DOMAIN: z.string().optional(),
  PORT: z.coerce.number().default(80)
});

export const env = envSchema.parse(process.env);
