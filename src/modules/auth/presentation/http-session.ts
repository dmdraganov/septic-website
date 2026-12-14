import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { cache } from 'react';
import { getSiteConfig } from '@/shared/config/env-config';
import { getCurrentUser } from '../application/get-current-user';
import type { Session } from '../domain/session';

export const sessionCookieName = 'session';

export async function setSessionCookie({ token, expiresAt }: Session) {
  (await cookies()).set(sessionCookieName, token, {
    httpOnly: true,
    secure: getSiteConfig().NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export async function getSessionToken() {
  const cookieStore = await cookies();
  return cookieStore.get(sessionCookieName)?.value;
}

export const getSessionUser = cache(async () =>
  getCurrentUser(await getSessionToken())
);

export function getRequestUser(request: NextRequest) {
  return getCurrentUser(request.cookies.get(sessionCookieName)?.value);
}
