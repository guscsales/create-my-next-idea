import path from 'node:path';
import { env } from '@/env';

export const site = {
  url: env.NEXT_PUBLIC_WEBSITE_URL.replace(/\/$/, ''),
  name: 'Create My Next Idea',
  description:
    'A SaaS boilerplate built with Next.js, Better Auth, Stripe, and Drizzle.'
} as const;

export const canonical = (p: string) =>
  `${site.url}${p.startsWith('/') ? p : `/${p}`}`;

export function getCMSBasePath(): string {
  return path.join(process.cwd(), './.cms/database');
}
