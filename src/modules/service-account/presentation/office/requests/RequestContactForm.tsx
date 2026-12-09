'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ActionField as Field,
  HiddenFields as Hidden,
} from '@/shared/presentation/components/forms/ActionForm';
import { OfficeDateField } from '../OfficeDateField';
import { OfficeForm } from '../OfficeForm';
import { recordContact } from './request-actions';
import type { RequestSnapshot, Staff } from './office-request-detail-types';
import {
  ManualContactOutcomeFields,
  type ManualContactTask,
} from './ManualContactOutcomeFields';

export function RequestContactForm({
  snapshot,
  commandKey,
  active,
  deadline,
  overdue,
  manualTask,
  staff = [],
  back,
}: {
  snapshot: RequestSnapshot;
  commandKey: string;
  active: boolean;
  deadline?: string;
  overdue: boolean;
  manualTask?: ManualContactTask;
  staff?: Staff;
  back?: string;
}) {
  const [deadlineAction, setDeadlineAction] = useState<string>();
  const initialDeadlineAction = overdue ? '' : 'keep';
  const keepLabel = overdue
    ? 'Оставить просроченный срок'
    : deadline
      ? 'Сохранить текущий срок'
      : 'Оставить без срока';

  return (
    <div onReset={() => setDeadlineAction(undefined)}>
      <OfficeForm
        action={recordContact}
        submit="Записать контакт"
        protectChanges
        resetOnSuccess
      >
        <Hidden
          fields={{
            ...snapshot,
            operation: 'contact',
            key: commandKey,
            manualId: manualTask?.id,
            back,
          }}
        />
        {manualTask && (
          <ManualContactOutcomeFields task={manualTask} staff={staff} />
        )}
        <Field
          name="summary"
          label="Результат звонка или сообщения"
          type="textarea"
          required
          maxLength={2000}
        />
        <OfficeDateField
          name="contactAt"
          label="Когда связались, МСК"
          withTime
          hint="Пустое поле означает текущее время."
        />
        {active && (
          <>
            <Field
              key={initialDeadlineAction}
              name="nextContactAction"
              label="Срок следующего контакта по заявке"
              initial={initialDeadlineAction}
              options={[
                ...(overdue ? [{ value: '', label: 'Выберите…' }] : []),
                { value: 'keep', label: keepLabel },
                { value: 'retry', label: 'Назначить новый срок' },
                ...(deadline ? [{ value: 'clear', label: 'Снять срок' }] : []),
              ]}
              onChange={(event) => setDeadlineAction(event.currentTarget.value)}
              hint={
                deadline
                  ? `Текущий срок — ${deadline}, МСК.${overdue ? ' Срок прошёл.' : ''}`
                  : undefined
              }
              required={overdue}
            />
            {deadlineAction === 'retry' && (
              <OfficeDateField
                name="nextContactAt"
                label="Новый срок, МСК"
                withTime
                required
              />
            )}
            <Field
              name="continueTo"
              label="После записи контакта"
              options={[
                { value: '', label: 'Остаться в карточке' },
                { value: 'schedule', label: 'Перейти к планированию выезда' },
                { value: 'outcome', label: 'Перейти к итогу заявки' },
              ]}
            />
          </>
        )}
      </OfficeForm>
      {back && (
        <Link className="office-text-link" href={back}>
          Вернуться
        </Link>
      )}
    </div>
  );
}
