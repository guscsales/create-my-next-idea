import { cmniConfig } from '@repo/config';
import { type NextRequest, NextResponse } from 'next/server';
import { applyLocaleToResponse } from '@/lib/i18n/server';

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const authenticatedPathPatterns = cmniConfig.authenticatedPaths.map(
  (pattern) => new RegExp(pattern)
);

let setupCompleted = false;

function isAdminScopePath(pathname: string): boolean {
  return pathname.startsWith('/admin') || pathname.startsWith('/auth');
}

/**
 * Backend setup check (`GET /api/admin/setup` → `{ setupRequired }`), replacing
 * the legacy in-process `isSetupRequired()`. Fails open (setup NOT required) on
 * a network/parse error so a backend blip never traps every request on
 * `/admin/setup`.
 */
async function _isSetupRequired(cookie: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/admin/setup`, {
      headers: { cookie },
      cache: 'no-store'
    });
    if (!res.ok) return false;
    const body = (await res.json().catch(() => null)) as {
      setupRequired?: boolean;
    } | null;
    return body?.setupRequired === true;
  } catch {
    return false;
  }
}

/**
 * Optimistic session presence check via the backend's raw
 * `GET /api/auth/get-session` (the proxy only needs "is there a session" — the
 * enriched read + real authorization happen in the page guards). Fails open (no
 * redirect) on a backend error; the page-level `requireSession` remains the
 * authoritative gate.
 */
async function _hasSession(cookie: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/auth/get-session`, {
      headers: { cookie },
      cache: 'no-store'
    });
    if (!res.ok) return false;
    const session = await res.json().catch(() => null);
    return session != null;
  } catch {
    return true;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const cookie = request.headers.get('cookie') ?? '';

  const isSetupPath = pathname === '/admin/setup';
  const isAuthenticatedPath =
    !isSetupPath &&
    authenticatedPathPatterns.some((regex) => regex.test(pathname));

  if (isAuthenticatedPath && !setupCompleted) {
    const required = await _isSetupRequired(cookie);
    if (required) {
      return NextResponse.redirect(new URL('/admin/setup', request.url));
    }
    setupCompleted = true;
  }

  if (isAuthenticatedPath) {
    const hasSession = await _hasSession(cookie);
    if (!hasSession) {
      const loginUrl = new URL('/auth/login', request.url);
      loginUrl.searchParams.set('r', pathname + request.nextUrl.search);
      return NextResponse.redirect(loginUrl);
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-pathname', pathname);
  const res = NextResponse.next({ request: { headers: requestHeaders } });

  if (isAdminScopePath(pathname)) {
    return applyLocaleToResponse(request, res, 'admin');
  }

  return res;
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.png).*)']
};
