'use client';

import { useState } from 'react';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { changeOfficeRole } from './access-actions';
import { officeRoleLabels } from '../labels';

const adminSections = '«Доступ», «Журнал», каталог и документы';
const managerSections =
  'заявки, выезды, клиенты, установки, отзывы и уведомления';

function effectOfRoleChange(current: string, next: string) {
  if (current === next) return '';
  if (next === 'user')
    return 'Закроется рабочая панель. Личный кабинет останется доступен. Открытые заявки сотрудника останутся без ответственного.';
  if (current === 'admin')
    return `Закроются ${adminSections}. Рабочие разделы останутся доступны, открытые заявки сохранят ответственного.`;
  if (next === 'admin' && current === 'manager')
    return `Откроются ${adminSections}.`;
  return next === 'admin'
    ? `Откроется рабочая панель, включая ${managerSections}, а также ${adminSections}.`
    : `Откроется рабочая панель: ${managerSections}.`;
}

export function OfficeRoleForm({
  user,
  ownAccount,
  lastAdmin,
}: {
  user: { id: number; name: string | null; email: string; role: string };
  ownAccount: boolean;
  lastAdmin: boolean;
}) {
  const [selection, setSelection] = useState({
    base: user.role,
    value: user.role,
  });
  const selected = selection.base === user.role ? selection.value : user.role;
  const currentLabel = officeRoleLabels[user.role] ?? user.role;
  const targetLabel = officeRoleLabels[selected] ?? selected;
  const person = user.name ? `${user.name}, ${user.email}` : user.email;
  const revoke = selected === 'user' && selected !== user.role;
  const consequences = effectOfRoleChange(user.role, selected);
  const destination =
    ownAccount && selected !== user.role
      ? selected === 'manager'
        ? 'После сохранения откроется раздел «Сегодня».'
        : 'После сохранения откроется личный кабинет.'
      : '';
  const transition = `${person}, аккаунт №${user.id}. Роль изменится с «${currentLabel}» на «${targetLabel}».`;

  return (
    <>
      <div className="office-meta">
        <strong>{person}</strong>
        <span>Текущая роль: {currentLabel}</span>
        {ownAccount && <span>Ваш аккаунт</span>}
      </div>
      {lastAdmin ? (
        <p className="office-muted">
          Это единственный администратор. Сначала назначьте другого
          администратора, чтобы изменить эту роль.
        </p>
      ) : (
        <OfficeForm
          action={changeOfficeRole}
          submit={revoke ? 'Отозвать доступ' : 'Назначить роль'}
          pendingLabel={revoke ? 'Отзываем доступ…' : 'Назначаем роль…'}
          submitDisabled={selected === user.role}
          confirmation={[transition, consequences, destination]
            .filter(Boolean)
            .join(' ')}
          snapshotFields={['expectedRole']}
        >
          <Hidden
            fields={{
              operation: 'role',
              userId: user.id,
              expectedRole: user.role,
            }}
          />
          <Field
            key={user.role}
            name="role"
            label="Новая роль"
            initial={user.role}
            required
            hint={
              [consequences, destination].filter(Boolean).join(' ') ||
              'Выберите новую роль, чтобы увидеть, какие права изменятся.'
            }
            options={Object.entries(officeRoleLabels).map(([value, label]) => ({
              value,
              label,
            }))}
            onChange={(event) =>
              setSelection({
                base: user.role,
                value: event.currentTarget.value,
              })
            }
          />
        </OfficeForm>
      )}
    </>
  );
}
