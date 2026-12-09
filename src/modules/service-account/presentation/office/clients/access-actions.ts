'use server';

import { requireRole } from '@/modules/auth/application/require-role';
import { staffRoles } from '@/shared/domain/office-operation';
import { clientList } from '../../../infra/office/clients.queries';
import { token } from '../office-action-support';
import {
  officeAccountSearchSchema,
  requestAccountSearchSchema,
} from '../office-form-schemas';
import { officeRoleLabels } from '../labels';
import { runOfficeForm } from '../run-office-form';

export async function changeOfficeRole(data: FormData) {
  if (data.get('role') === 'user' && !data.get('expectedAssignments'))
    return {
      error: 'Загрузите список открытых заявок перед отзывом доступа.',
      reload: true,
    };
  return runOfficeForm(
    data,
    'role',
    (
      { ownRoleChanged, affectedAssignments },
      { role, assignmentDestination }
    ) => {
      if (ownRoleChanged)
        return {
          href:
            role === 'manager'
              ? '/admin?roleChanged=1'
              : '/account?roleChanged=1',
        };
      const change = `Назначена роль «${officeRoleLabels[String(role)]}».`;
      if (!affectedAssignments) return { message: change };
      const assignments =
        assignmentDestination && assignmentDestination !== 'unassigned'
          ? `Открытые заявки переданы сотруднику (${affectedAssignments}).`
          : `Открытые заявки оставлены без ответственного (${affectedAssignments}).`;
      return { message: change + ' ' + assignments };
    }
  );
}

export async function findOfficeAccounts(query: string, requestSearch = false) {
  await requireRole(await token(), staffRoles);
  const schema = requestSearch
    ? requestAccountSearchSchema
    : officeAccountSearchSchema;
  const { query: q } = schema.parse({ query });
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
