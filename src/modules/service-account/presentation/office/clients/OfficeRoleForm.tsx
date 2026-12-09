'use client';

import { useState } from 'react';
import Link from 'next/link';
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

export type RoleAssignmentPreview = {
  count: number;
  signature: string;
  href: string;
  recipients: { value: string; label: string }[];
};

function effectOfRoleChange(current: string, next: string) {
  if (current === next) return '';
  if (next === 'user')
    return 'Закроется рабочая панель. Личный кабинет останется доступен.';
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
  assignments,
}: {
  user: { id: number; name: string | null; email: string; role: string };
  ownAccount: boolean;
  lastAdmin: boolean;
  assignments?: RoleAssignmentPreview;
}) {
  const [selection, setSelection] = useState({
    base: user.role,
    value: user.role,
  });
  const selected = selection.base === user.role ? selection.value : user.role;
  const [assignmentDestination, setAssignmentDestination] = useState('');
  const currentLabel = officeRoleLabels[user.role] ?? user.role;
  const targetLabel = officeRoleLabels[selected] ?? selected;
  const person = user.name ? `${user.name}, ${user.email}` : user.email;
  const revoke = selected === 'user' && selected !== user.role;
  const assignmentCount = revoke ? (assignments?.count ?? 0) : 0;
  const recipient = assignments?.recipients.find(
    ({ value }) => value === assignmentDestination
  );
  const assignmentEffect = !revoke
    ? ''
    : assignmentCount === 0
      ? 'Открытых заявок у сотрудника нет.'
      : recipient
        ? `Получатель открытых заявок (${assignmentCount}) — ${recipient.label}.`
        : `Открытые заявки (${assignmentCount}) останутся без ответственного.`;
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
          confirmation={[
            transition,
            consequences,
            assignmentEffect,
            destination,
          ]
            .filter(Boolean)
            .join(' ')}
          snapshotFields={['expectedRole', 'expectedAssignments']}
        >
          <Hidden
            fields={{
              operation: 'role',
              userId: user.id,
              expectedRole: user.role,
              ...(assignments
                ? { expectedAssignments: assignments.signature }
                : {}),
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
            onChange={(event) => {
              setSelection({
                base: user.role,
                value: event.currentTarget.value,
              });
              setAssignmentDestination('');
            }}
          />
          {revoke && assignments && (
            <div className="office-meta">
              {assignmentCount > 0 ? (
                <Link
                  className="office-text-link"
                  href={assignments.href}
                  target="_blank"
                  rel="noreferrer"
                >
                  Открытые заявки сотрудника ({assignmentCount}, новая вкладка)
                </Link>
              ) : (
                <span>У сотрудника нет открытых заявок.</span>
              )}
            </div>
          )}
          {revoke && assignments && assignmentCount > 0 && (
            <Field
              name="assignmentDestination"
              label="Кому передать открытые заявки"
              initial=""
              required
              options={[
                { value: '', label: 'Выберите действие' },
                { value: 'unassigned', label: 'Оставить без ответственного' },
                ...assignments.recipients,
              ]}
              onChange={(event) =>
                setAssignmentDestination(event.currentTarget.value)
              }
            />
          )}
        </OfficeForm>
      )}
    </>
  );
}
