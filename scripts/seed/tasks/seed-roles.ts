import type { DbClient } from '@/shared/infra/db/db';
import { rolesTable } from '@/shared/infra/db/schema';

export async function seedRoles(db: DbClient) {
  await db
    .insert(rolesTable)
    .values([{ name: 'user' }, { name: 'manager' }, { name: 'admin' }])
    .onConflictDoNothing({ target: rolesTable.name });
}
