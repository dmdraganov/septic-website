'use server';

import { requireRole } from '@/modules/auth/application/require-role';
import { staffRoles } from '@/shared/domain/office-operation';
import { clientList } from '../../../infra/office/clients.queries';
import { token } from '../office-action-support';
import { requestAccountSearchSchema } from '../office-form-schemas';
import { roleChangeResult } from './client-profile';
import { runOfficeForm } from '../run-office-form';

export async function changeOfficeRole(data: FormData) {
  return runOfficeForm(
    data,
    'role',
    ({ ownRoleChanged, affectedAssignments }, { role }) =>
      roleChangeResult(String(role), ownRoleChanged, affectedAssignments)
  );
}

export async function findOfficeAccounts(query: string) {
  await requireRole(await token(), staffRoles);
  const { query: q } = requestAccountSearchSchema.parse({ query });
  const rows = await clientList({ q }, 12);
  return {
    accounts: rows.map(({ id, name, email, phone }) => ({
      id,
      name,
      email,
      phone,
    })),
    total: rows[0]?.total ?? 0,
  };
}
