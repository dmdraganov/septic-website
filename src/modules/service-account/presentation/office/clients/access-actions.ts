'use server';

import { requireRole } from '@/modules/auth/application/require-role';
import { staffRoles } from '@/shared/domain/office-operation';
import { clientList } from '../../../infra/office/clients.queries';
import { token } from '../office-action-support';
import { requestAccountSearchSchema } from '../office-form-schemas';
import { officeRoleLabels } from '../labels';
import { runOfficeForm } from '../run-office-form';

export async function changeOfficeRole(data: FormData) {
  return runOfficeForm(
    data,
    'role',
    ({ ownRoleChanged, affectedAssignments }, { role }) => {
      if (ownRoleChanged)
        return {
          href:
            role === 'manager'
              ? '/admin?roleChanged=1'
              : '/account?roleChanged=1',
        };
      const change = `Назначена роль «${officeRoleLabels[String(role)]}».`;
      if (!affectedAssignments) return { message: change };
      const assignments = `Открытые заявки возвращены в общую очередь (${affectedAssignments}).`;
      return { message: change + ' ' + assignments };
    }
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
