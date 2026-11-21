'use client';

import { LoaderCircle, LogOut } from 'lucide-react';
import { useActionState } from 'react';
import { logoutAction } from '../actions/auth';

export function LogoutForm({
  buttonClassName = 'text-button',
}: {
  buttonClassName?: string;
}) {
  const [error, submit, pending] = useActionState(async () => {
    const failure = await logoutAction();
    if (!failure) window.location.replace('/');
    return failure;
  }, null);

  return (
    <form action={submit} data-confirm-navigation>
      <button
        className={buttonClassName}
        type="submit"
        disabled={pending}
        aria-busy={pending}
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
        Выйти из аккаунта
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
