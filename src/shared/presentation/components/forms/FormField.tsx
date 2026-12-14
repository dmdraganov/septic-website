import type { ReactNode } from 'react';

export function FormField({
  id,
  label,
  error,
  errorRole,
  children,
}: {
  id: string;
  label: ReactNode;
  error?: string;
  errorRole?: 'alert';
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {error ? (
        <span className="field-error" id={`${id}-error`} role={errorRole}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
