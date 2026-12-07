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
  return runOfficeForm(data, 'role', ({ ownRoleChanged }, { role }) =>
    ownRoleChanged
      ? {
          href:
            role === 'manager'
              ? '/admin?roleChanged=1'
              : '/account?roleChanged=1',
        }
      : { message: `Назначена роль «${officeRoleLabels[String(role)]}».` }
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
