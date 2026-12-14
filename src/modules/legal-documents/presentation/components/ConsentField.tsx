'use client';

import Link from 'next/link';
import { useId, type ComponentProps } from 'react';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import {
  FormLoadFeedback,
  type FormLoadStatus,
} from '@/shared/presentation/components/forms/FormLoadFeedback';

export function ConsentField({
  error = '',
  purpose,
  loadStatus,
  onRetry,
  ...inputProps
}: Omit<ComponentProps<'input'>, 'id' | 'type' | 'disabled'> & {
  error?: string;
  purpose: string;
  loadStatus: FormLoadStatus;
  onRetry: () => void;
}) {
  const id = useId();
  const loading = loadStatus === 'loading' || loadStatus === 'retrying';
  const validationError = loadStatus === 'ready' && error;
  const loadErrorId = `${id}-load-error`;

  return (
    <div className="consent-field">
      <label className="consent-control" htmlFor={id}>
        {loading && <Skeleton className="size-6" />}
        <input
          {...inputProps}
          id={id}
          name={inputProps.name ?? 'consent'}
          type="checkbox"
          hidden={loading}
          disabled={loadStatus !== 'ready'}
          required
          aria-invalid={Boolean(validationError)}
          aria-describedby={
            loadStatus === 'error'
              ? loadErrorId
              : validationError
                ? `${id}-error`
                : undefined
          }
        />
        <span>
          Даю{' '}
          <Link href="/consent" target="_blank" rel="noopener noreferrer">
            согласие на обработку персональных данных
          </Link>{' '}
          {purpose} *
        </span>
      </label>
      <FormLoadFeedback
        status={loadStatus}
        loadingMessage="Загружаем согласие…"
        errorMessage="Не удалось загрузить согласие."
        retryLabel="Повторить загрузку согласия"
        onRetry={onRetry}
        controlId={id}
        errorId={loadErrorId}
      />
      <p className="caption">
        <Link href="/privacy" target="_blank" rel="noopener noreferrer">
          Политика обработки персональных данных
        </Link>
      </p>
      {validationError ? (
        <span className="field-error" id={`${id}-error`} role="alert">
          {validationError}
        </span>
      ) : null}
    </div>
  );
}
