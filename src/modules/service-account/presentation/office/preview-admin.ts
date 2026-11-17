import { cookies } from 'next/headers';
import { requireRole } from '@/modules/auth/application/require-role';
import { sessionCookieName } from '@/modules/auth/presentation/http-session';

export async function adminId() {
  return (
    await requireRole((await cookies()).get(sessionCookieName)?.value, [
      'admin',
    ])
  ).id;
}
