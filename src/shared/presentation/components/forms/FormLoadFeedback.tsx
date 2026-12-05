'use client';

import { useLayoutEffect, useRef } from 'react';

export type FormLoadStatus = 'loading' | 'retrying' | 'error' | 'ready';

export function FormLoadFeedback({
  status,
  loadingMessage,
  errorMessage,
  retryLabel,
  onRetry,
  controlId,
  errorId,
}: {
  status: FormLoadStatus;
  loadingMessage: string;
  errorMessage: string;
  retryLabel: string;
  onRetry: () => void;
  controlId: string;
  errorId: string;
}) {
  const retryButton = useRef<HTMLButtonElement>(null);
  const retrying = status === 'retrying';
  const failed = status === 'error';
  const showRetry = failed || retrying;

  useLayoutEffect(() => {
    if (status === 'ready' && document.activeElement === retryButton.current) {
      document.getElementById(controlId)?.focus();
    }
  }, [controlId, status]);

  return (
    <>
      <span className="sr-only" role="status">
        {status === 'loading' || retrying ? loadingMessage : ''}
      </span>
      <span
        className={failed ? 'field-error' : 'sr-only'}
        id={errorId}
        role="alert"
      >
        {failed ? errorMessage : ''}
      </span>
      <button
        ref={retryButton}
        className="text-button form-load-retry"
        type="button"
        data-inactive={showRetry ? undefined : ''}
        tabIndex={showRetry ? undefined : -1}
        aria-label={retryLabel}
        aria-disabled={retrying || undefined}
        onClick={failed ? onRetry : undefined}
      >
        Повторить загрузку
      </button>
    </>
  );
}
