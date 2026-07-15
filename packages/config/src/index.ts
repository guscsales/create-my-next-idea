import path from 'node:path';
import { cmniConfig } from './cmni-config';

export { cmniConfig } from './cmni-config';

// Read the public website URL straight from the environment so this shared
// package stays decoupled from any single app's env module. It is a
// NEXT_PUBLIC_* build-time var; fall back to the local dev origin when unset
// (e.g. tooling that imports the config barrel without a full env).
const websiteUrl =
  process.env.NEXT_PUBLIC_WEBSITE_URL ?? 'http://localhost:7879';

export const site = {
  url: websiteUrl.replace(/\/$/, ''),
  name: 'Create My Next Idea',
  description:
    'A SaaS boilerplate built with Next.js, Better Auth, Stripe, and Drizzle.'
} as const;

export const canonical = (p: string) =>
  `${site.url}${p.startsWith('/') ? p : `/${p}`}`;

export function getCMSBasePath(): string {
  return path.join(process.cwd(), './.cms/database');
}

export function getAuthenticatedPaths(): string[] {
  return cmniConfig.authenticatedPaths;
}
