import { AuthError } from '../domain/auth-error';
import { requireUser } from './require-user';

export async function requireRole(
  token: string | null | undefined,
  allowedRoles: readonly string[]
) {
  const user = await requireUser(token);
  if (!allowedRoles.includes(user.role.name)) throw new AuthError('forbidden');

  return user;
}
