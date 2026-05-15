import { headers } from 'next/headers';
import { type NextRequest, NextResponse } from 'next/server';
import { cmniConfig } from '@/cmni-config';
import { isSetupRequired } from '@/packages/factory/setup/services/setup-service';
import { auth } from '@/packages/plugins/auth/auth';
import { applyLocaleToResponse } from '@/packages/plugins/i18n/server';

const authenticatedPathPatterns = cmniConfig.authenticatedPaths.map(
  (pattern) => new RegExp(pattern)
);

let setupCompleted = false;

function isAdminScopePath(pathname: string): boolean {
  return pathname.startsWith('/admin') || pathname.startsWith('/auth');
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isSetupPath = pathname === '/admin/setup';
  const isAuthenticatedPath =
    !isSetupPath &&
    authenticatedPathPatterns.some((regex) => regex.test(pathname));

  if (isAuthenticatedPath && !setupCompleted) {
    const required = await isSetupRequired();
    if (required) {
      return NextResponse.redirect(new URL('/admin/setup', request.url));
    }
    setupCompleted = true;
  }

  if (isAuthenticatedPath) {
    const session = await auth.api.getSession({
      headers: await headers()
    });

    if (!session) {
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
