import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Runs before every page (Next.js 16 renamed "middleware.ts" to "proxy.ts").
// Visitors who are not logged in are sent to the login page.
//
// Important: this only checks that a login cookie EXISTS. It does not check that the
// token is valid (the frontend doesn't know the JWT secret). The real security is the
// backend: every protected API route checks the token with JwtGuard.

// Pages anyone can open without being logged in.
const PUBLIC_PATHS = ['/auth', '/terms', '/privacy'];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(path => pathname === path || pathname.startsWith(`${path}/`));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (process.env.NODE_ENV === 'development') {
    return NextResponse.next();
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  // The access token cookie disappears after 15 minutes, but the refresh token
  // (7 days) can still get a new one, so either cookie means "logged in".
  const isLoggedIn =
    request.cookies.has('accessToken') || request.cookies.has('refreshToken');

  if (isLoggedIn) {
    return NextResponse.next();
  }

  // Remember where the user wanted to go: /auth/login?next=/chat
  const loginUrl = new URL('/auth/login', request.url);
  loginUrl.searchParams.set('next', pathname);
  return NextResponse.redirect(loginUrl);
}

// Which requests run the proxy: every page, but NOT
// - /api/...      (the backend answers 401 itself)
// - /_next/...    (Next.js JavaScript, CSS and images)
// - files with an extension, like /logo.png or /favicon.ico (files in public/)
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|.*\\..*).*)'],
};
