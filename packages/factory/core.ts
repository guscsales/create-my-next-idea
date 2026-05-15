import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { auth } from '@/packages/plugins/auth/auth';
import { getOrganizationByApiKey } from './organizations/services/organization-service';

type Session = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

export type AuthResult =
  | { type: 'session'; session: Session }
  | { type: 'apiKey'; organizationId: string };

/**
 * Authenticate a request via session cookie OR x-api-key header.
 * Returns the auth context or null if neither is valid.
 */
export async function authenticateRequest(
  organizationId: string
): Promise<AuthResult | null> {
  const reqHeaders = await headers();

  // 1. Try session auth first (cheaper — cookie is already present)
  const session = await auth.api.getSession({ headers: reqHeaders });
  if (session) {
    return { type: 'session', session };
  }

  // 2. Try API key auth
  const apiKey = reqHeaders.get('x-api-key');
  if (apiKey) {
    const org = await getOrganizationByApiKey(apiKey);
    if (org && org.id === organizationId) {
      return { type: 'apiKey', organizationId: org.id };
    }
  }

  return null;
}

/**
 * Require authentication via session or API key.
 * Returns a 401 NextResponse if neither is valid, or the AuthResult.
 */
export async function requireAuth(
  organizationId: string
): Promise<AuthResult | NextResponse> {
  const result = await authenticateRequest(organizationId);
  if (!result) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return result;
}

/**
 * Require session-only authentication (no API key).
 * Used for write operations that should only be accessible from the admin panel.
 */
export async function requireSession(
  _organizationId: string
): Promise<{ session: Session } | NextResponse> {
  const reqHeaders = await headers();
  const session = await auth.api.getSession({ headers: reqHeaders });

  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  return { session };
}
