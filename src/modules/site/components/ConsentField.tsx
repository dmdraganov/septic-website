'use client';

import { useId } from 'react';
import Link from 'next/link';

export function ConsentField({
  checked,
  onChange,
  error,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  error: string;
}) {
  const id = useId();
  return (
    <div className="consent-field">
      <label className="consent-control" htmlFor={id}>
        <input
          id={id}
          name="consent"
          type="checkbox"
          required
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <span>
          Даю{' '}
          <Link href="/consent" target="_blank" rel="noopener noreferrer">
            согласие на обработку персональных данных
          </Link>{' '}
          в соответствии с{' '}
          <Link href="/privacy" target="_blank" rel="noopener noreferrer">
            политикой конфиденциальности
          </Link>{' '}
          *
        </span>
      </label>
      {error ? (
        <span className="field-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
