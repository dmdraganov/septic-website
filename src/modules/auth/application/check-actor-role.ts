import { eq } from 'drizzle-orm';
import type { TransactionClient } from '@/shared/infra/db/db';
import { rolesTable, usersTable } from '@/shared/infra/db/schema';
import { AuthError } from '../domain/auth-error';
import type { requireRole } from './require-role';

export type RoleActor = Pick<
  Awaited<ReturnType<typeof requireRole>>,
  'id' | 'authVersion'
>;

export async function checkActorRole(
  tx: TransactionClient,
  actor: RoleActor,
  allowed: readonly string[]
) {
  const [current] = await tx
    .select({ role: rolesTable.name, authVersion: usersTable.authVersion })
    .from(usersTable)
    .innerJoin(rolesTable, eq(rolesTable.id, usersTable.roleId))
    .where(eq(usersTable.id, actor.id))
    .for('share', { of: usersTable });
  if (
    !current ||
    current.authVersion !== actor.authVersion ||
    !allowed.some((role) => role === current.role)
  )
    throw new AuthError('forbidden');
  return current.role;
}
