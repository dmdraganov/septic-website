'use client';

import { useState } from 'react';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { showsRequestCloseReason } from '../../../domain/office-request';
import { reasonOptions } from './office-request-ui';

export function RequestStatusFilters({
  initialStatus,
  initialReason,
  statusOptions,
}: {
  initialStatus?: string;
  initialReason?: string;
  statusOptions: { value: string; label: string }[];
}) {
  const [status, setStatus] = useState(initialStatus);
  const [reason, setReason] = useState(initialReason);

  return (
    <>
      <Field
        name="status"
        label="Статус"
        initial={initialStatus}
        options={statusOptions}
        onChange={(event) => {
          setStatus(event.currentTarget.value);
          setReason(undefined);
        }}
      />
      {showsRequestCloseReason(status) && (
        <Field
          name="reason"
          label="Причина закрытия"
          initial={reason}
          options={[{ value: '', label: 'Любая причина' }, ...reasonOptions]}
        />
      )}
    </>
  );
}
