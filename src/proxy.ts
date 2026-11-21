import { NextResponse, type NextRequest } from 'next/server';

export function proxy({ nextUrl }: NextRequest) {
  const canonical = nextUrl.clone();
  canonical.pathname = canonical.pathname.toLowerCase();
  if (canonical.pathname !== nextUrl.pathname) {
    return NextResponse.redirect(canonical, 308);
  }
}

export const config = {
  matcher: '/products/:slug([a-zA-Z0-9-]*[A-Z][a-zA-Z0-9-]*)',
};
