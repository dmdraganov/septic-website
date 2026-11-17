'use client';

import { useState } from 'react';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { officeAction } from '../office-actions';
import { officeRoleLabels } from '../labels';

export function OfficeRoleForm({
  user,
}: {
  user: { id: number; name: string | null; email: string; role: string };
}) {
  const [selection, setSelection] = useState({
    base: user.role,
    value: user.role,
  });
  const selected = selection.base === user.role ? selection.value : user.role;
  const revoke = selected === 'user';
  const transition = `${user.name ?? user.email}. Роль изменится с «${officeRoleLabels[user.role] ?? user.role}» на «${officeRoleLabels[selected]}».`;

  return (
    <OfficeForm
      action={officeAction}
      submit={
        revoke && selected !== user.role ? 'Отозвать доступ' : 'Назначить роль'
      }
      pendingLabel={revoke ? 'Отзываем доступ…' : 'Назначаем роль…'}
      successLabel={revoke ? 'Служебный доступ отозван.' : 'Роль назначена.'}
      submitDisabled={selected === user.role}
      confirmation={
        revoke
          ? transition +
            ' Служебный доступ закроется. Открытые заявки сотрудника останутся без ответственного.'
          : transition + ' Права изменятся при следующем запросе.'
      }
    >
      <Hidden fields={{ operation: 'role', userId: user.id }} />
      <Field
        key={user.role}
        name="role"
        label="Роль"
        initial={user.role}
        required
        options={Object.entries(officeRoleLabels).map(([value, label]) => ({
          value,
          label,
        }))}
        onChange={(event) =>
          setSelection({ base: user.role, value: event.currentTarget.value })
        }
      />
    </OfficeForm>
  );
}
