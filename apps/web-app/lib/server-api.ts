import 'server-only';

import { headers } from 'next/headers';
import { env } from '@/env';

/**
 * Server-side backend fetch helpers. The frontend-only web-app can no longer
 * read the database from RSCs, so server components fetch from the Elysia
 * backend, forwarding the incoming request cookie so the backend session guards
 * see the caller's session. Mirrors the cookie-forwarding pattern in
 * `lib/auth-guards.ts`.
 */
async function _cookieHeader(): Promise<string> {
  const h = await headers();
  return h.get('cookie') ?? '';
}

export async function backendFetch(
  path: string,
  init?: RequestInit
): Promise<Response> {
  return fetch(`${env.NEXT_PUBLIC_API_URL}${path}`, {
    ...init,
    headers: {
      cookie: await _cookieHeader(),
      ...(init?.headers ?? {})
    },
    cache: 'no-store'
  });
}

/** GET `path` and parse JSON, or `null` on any non-OK / parse failure. */
export async function backendGetJson<T>(path: string): Promise<T | null> {
  const res = await backendFetch(path);
  if (!res.ok) return null;
  return (await res.json().catch(() => null)) as T | null;
}
