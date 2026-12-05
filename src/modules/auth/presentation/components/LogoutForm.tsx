'use client';

import { LoaderCircle, LogOut } from 'lucide-react';
import { useActionState } from 'react';
import { logoutAction } from '../actions/auth';

export function LogoutForm({
  buttonClassName = 'text-button',
  iconOnly = false,
}: {
  buttonClassName?: string;
  iconOnly?: boolean;
}) {
  const [error, submit, pending] = useActionState(async () => {
    const failure = await logoutAction();
    if (!failure) window.location.replace('/');
    return failure;
  }, null);
  const label = 'Выйти из аккаунта';

  return (
    <form action={submit} data-confirm-navigation>
      <button
        className={buttonClassName}
        type="submit"
        disabled={pending}
        aria-busy={pending}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
      >
        {pending ? (
          <LoaderCircle
            className="loading-spinner"
            size={20}
            aria-hidden="true"
          />
        ) : (
          <LogOut size={20} aria-hidden="true" />
        )}
        {!iconOnly && label}
      </button>
      <span className="sr-only" role="status">
        {pending ? 'Выходим из аккаунта…' : ''}
      </span>
      {error && !pending ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
