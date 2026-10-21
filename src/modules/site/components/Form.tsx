import type { ComponentProps, ReactNode, Ref } from 'react';
import { ArrowRight, Check, LoaderCircle } from 'lucide-react';
import { availableProducts } from '../data/site';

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

export function FormFeedback({ message }: { message: string }) {
  return (
    <span
      className="sr-only"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {message}
    </span>
  );
}

export function ModelSelect({
  emptyLabel = 'Без выбранной модели',
  ...props
}: ComponentProps<'select'> & { emptyLabel?: string }) {
  return (
    <select {...props}>
      <option value="">{emptyLabel}</option>
      {availableProducts.map((product) => (
        <option key={product.slug} value={product.name}>
          {product.name}
        </option>
      ))}
    </select>
  );
}

export function FormResult({
  title,
  heading: Heading,
  headingRef,
  announce = false,
  children,
}: {
  title: string;
  heading: 'h1' | 'h2' | 'h3';
  headingRef: Ref<HTMLHeadingElement>;
  announce?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className="form-result"
      role={announce ? 'status' : undefined}
      aria-live={announce ? 'polite' : undefined}
    >
      <span className="result-icon">
        <Check aria-hidden="true" />
      </span>
      <Heading ref={headingRef} tabIndex={-1}>
        {title}
      </Heading>
      {children}
    </div>
  );
}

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
