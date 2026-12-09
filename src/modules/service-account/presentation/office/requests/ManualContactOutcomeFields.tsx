'use client';

import { useState } from 'react';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { OfficeDateField } from '../OfficeDateField';
import { when } from '../office-ui';
import type { Staff } from './office-request-detail-types';

export type ManualContactTask = {
  id: number;
  retryAt: Date | null;
  retryAssigneeId: number | null;
};

export function ManualContactOutcomeFields({
  task,
  staff,
}: {
  task: ManualContactTask;
  staff: Staff;
}) {
  const [outcome, setOutcome] = useState('');
  const assignee = staff.find(({ id }) => id === task.retryAssigneeId);
  return (
    <div className="office-stack" onReset={() => setOutcome('')}>
      {task.retryAt && (
        <p className="office-muted">
          Повторный контакт —{' '}
          <time dateTime={task.retryAt.toISOString()}>
            {when.format(task.retryAt)}, МСК
          </time>
          . Ответственный —{' '}
          {assignee?.name?.trim() || assignee?.email || 'не назначен'}.
        </p>
      )}
      <Field
        name="manualAction"
        label="Результат по задаче связи"
        options={[
          { value: '', label: 'Выберите…' },
          { value: 'resolve', label: 'Связались — закрыть задачу' },
          { value: 'retry', label: 'Нужен повторный контакт' },
        ]}
        onChange={(event) => setOutcome(event.currentTarget.value)}
        required
      />
      {outcome === 'retry' && (
        <div className="office-grid office-grid-two">
          <OfficeDateField
            name="manualRetryAt"
            label="Когда повторить контакт, МСК"
            withTime
            required
          />
          <Field
            name="manualAssigneeId"
            label="Кто свяжется"
            initial={assignee?.id}
            options={[
              { value: '', label: 'Выберите сотрудника' },
              ...staff.map(({ id, name, email }) => ({
                value: id,
                label: name?.trim() || email,
              })),
            ]}
            required
          />
        </div>
      )}
    </div>
  );
}
