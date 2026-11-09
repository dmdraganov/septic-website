import { cookies } from 'next/headers';
import { cache } from 'react';
import { getCurrentUser } from '../application/get-current-user';
import type { Session } from '../domain/session';

export const sessionCookieName = 'session';

export async function setSessionCookie({ token, expiresAt }: Session) {
  (await cookies()).set(sessionCookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export const getSessionUser = cache(async () => {
  const cookieStore = await cookies();
  return getCurrentUser(cookieStore.get(sessionCookieName)?.value);
});
