import { getUserById } from '@/modules/users/application/get-user-by-id';
import { findSessionIdentity } from './session';

export async function getCurrentUser(token: string | null | undefined) {
  const identity = await findSessionIdentity(token);
  if (identity === null) return null;

  const user = await getUserById(identity.userId);
  return user && user.authVersion === identity.authVersion ? user : null;
}
