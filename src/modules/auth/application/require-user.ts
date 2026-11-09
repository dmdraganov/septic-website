import { AuthError } from '../domain/auth-error';
import { getCurrentUser } from './get-current-user';

export async function requireUser(token: string | null | undefined) {
  const user = await getCurrentUser(token);
  if (!user) throw new AuthError('unauthenticated');

  return user;
}
