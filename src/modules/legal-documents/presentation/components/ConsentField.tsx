'use client';

import Link from 'next/link';
import { useId, type ComponentProps } from 'react';

export function ConsentField({
  error = '',
  purpose,
  ...inputProps
}: Omit<ComponentProps<'input'>, 'id' | 'type'> & {
  error?: string;
  purpose: string;
}) {
  const id = useId();
  return (
    <div className="consent-field">
      <label className="consent-control" htmlFor={id}>
        <input
          {...inputProps}
          id={id}
          name={inputProps.name ?? 'consent'}
          type="checkbox"
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <span>
          Даю{' '}
          <Link href="/consent" target="_blank" rel="noopener noreferrer">
            согласие на обработку персональных данных
          </Link>{' '}
          {purpose} *
        </span>
      </label>
      <p className="caption">
        <Link href="/privacy" target="_blank" rel="noopener noreferrer">
          Политика обработки персональных данных
        </Link>
      </p>
      {error ? (
        <span className="field-error" id={`${id}-error`} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
