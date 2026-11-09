import { LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';

export function AuthSubmitButton({
  pending,
  pendingLabel,
  disabled = false,
  children,
}: {
  pending: boolean;
  pendingLabel: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      className="button"
      type="submit"
      disabled={pending || disabled}
      aria-busy={pending}
    >
      {pending && (
        <LoaderCircle className="loading-spinner" aria-hidden="true" />
      )}
      {pending ? pendingLabel : children}
    </button>
  );
}
