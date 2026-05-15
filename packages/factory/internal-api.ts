import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { env } from '@/env';

/**
 * Require authentication via internal-api-key header.
 * Returns a 401 NextResponse if missing/invalid, or null if valid.
 */
export async function requireInternalApiKey(): Promise<NextResponse | null> {
  const reqHeaders = await headers();
  const apiKey = reqHeaders.get('internal-api-key');

  if (!apiKey || apiKey !== env.INTERNAL_API_KEY) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return null;
}
