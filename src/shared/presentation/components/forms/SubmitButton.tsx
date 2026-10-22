import { ArrowRight, LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';

export function SubmitButton({
  submitting,
  children,
}: {
  submitting: boolean;
  children: ReactNode;
}) {
  return (
    <button className="button wide" type="submit" disabled={submitting}>
      {submitting ? 'Отправляем…' : children}
      {submitting ? (
        <LoaderCircle className="loading-spinner" aria-hidden="true" />
      ) : (
        <ArrowRight aria-hidden="true" />
      )}
    </button>
  );
}
