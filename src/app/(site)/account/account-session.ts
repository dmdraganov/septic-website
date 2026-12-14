import { authPageHref } from '@/modules/auth/presentation/return-to';
import { getSessionUser } from '@/modules/auth/presentation/http-session';
import { redirect } from 'next/navigation';

export async function requireAccountUser(returnTo: string) {
  const user = await getSessionUser();
  if (!user) redirect(authPageHref('/login', returnTo));
  return user;
}
