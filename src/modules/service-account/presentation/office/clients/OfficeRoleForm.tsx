'use client';

import { useState } from 'react';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeForm } from '../OfficeForm';
import { changeOfficeRole } from './access-actions';
import { officeRoleLabels } from '../labels';
import { operations, management } from '../data/sections';
import { Panel } from '../office-ui';
import styles from './profile.module.css';
import { assignmentWarning } from './client-profile';

const sectionNames = (sections: typeof operations) =>
  sections.map(({ label }) => `«${label}»`).join(', ');
const adminSections = sectionNames(management);
const managerSections = sectionNames(operations);

function effectOfRoleChange(
  current: string,
  next: string,
  assignments: number | null
) {
  if (current === next) return '';
  if (next === 'user')
    return `Рабочая панель закроется. Личный кабинет останется доступен. ${assignmentWarning(assignments)}`;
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
  assignments: number | null;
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
  const consequences = effectOfRoleChange(user.role, selected, assignments);
  const destination =
    ownAccount && selected !== user.role
      ? selected === 'manager'
        ? 'После сохранения откроется раздел «Сегодня».'
        : 'После сохранения откроется личный кабинет.'
      : '';
  const transition = `${person}, аккаунт №${user.id}. Роль изменится с «${currentLabel}» на «${targetLabel}».`;

  return (
    <div className={`office-grid office-grid-two ${styles.roles}`}>
      <Panel title="Управление доступом">
        {lastAdmin ? (
          <p className="office-muted">
            Это единственный администратор. Сначала назначьте другого
            администратора, чтобы изменить эту роль.
          </p>
        ) : (
          <OfficeForm
            action={changeOfficeRole}
            destructive={revoke}
            submit={revoke ? 'Отозвать доступ к панели' : 'Назначить роль'}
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
              options={Object.entries(officeRoleLabels).map(
                ([value, label]) => ({
                  value,
                  label,
                })
              )}
              onChange={(event) => {
                setSelection({
                  base: user.role,
                  value: event.currentTarget.value,
                });
              }}
            />
            <div aria-live="polite">
              {consequences ? (
                <p
                  className={styles.effect}
                  data-warning={revoke || user.role === 'admin'}
                >
                  {consequences} {destination}
                </p>
              ) : (
                <p className="office-muted">
                  Выберите новую роль, чтобы увидеть, какие права изменятся.
                </p>
              )}
            </div>
          </OfficeForm>
        )}
      </Panel>
      <Panel
        title={
          selected === user.role ? 'Доступные разделы' : 'После смены роли'
        }
      >
        {selected === 'user' ? (
          <p className="office-muted">
            Только личный кабинет. Нет доступа к рабочей панели.
          </p>
        ) : (
          <ul className={styles.sections}>
            {[...operations, ...(selected === 'admin' ? management : [])].map(
              ({ href, label, Icon }) => (
                <li key={href}>
                  <Icon aria-hidden size={18} />
                  {label}
                </li>
              )
            )}
          </ul>
        )}
      </Panel>
    </div>
  );
}
