'use client';

import { useState } from 'react';
import { ActionField as Field } from '@/shared/presentation/components/forms/ActionForm';
import { sources } from '../labels';

export function OfficeRequestSource() {
  const [source, setSource] = useState('phone');
  return (
    <>
      <Field
        name="source"
        label="Источник"
        initial={source}
        options={Object.entries(sources)
          .filter(([value]) => value !== 'site')
          .map(([value, label]) => ({ value, label }))}
        onChange={(event) => setSource(event.currentTarget.value)}
        required
      />
      {source === 'messenger' && (
        <Field
          name="sourceContact"
          label="Контакт в мессенджере"
          maxLength={150}
          required
          placeholder="@имя или номер…"
          spellCheck={false}
        />
      )}
    </>
  );
}
