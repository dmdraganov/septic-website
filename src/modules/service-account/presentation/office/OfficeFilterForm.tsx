'use client';

import {
  createContext,
  useContext,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
} from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle } from 'lucide-react';
import {
  actionFieldErrors,
  focusInvalidActionField,
  useActionValidation,
} from '@/shared/presentation/components/forms/use-action-validation';
import { officeFilterSchema } from './search-params';

type FilterFormProps = Omit<
  ComponentProps<'form'>,
  'action' | 'method' | 'onSubmit'
> & { action: string };

const filterPending = createContext(false);

export function OfficeFilterSubmit({
  children,
  pendingLabel = 'Применяем…',
}: {
  children: string;
  pendingLabel?: string;
}) {
  const pending = useContext(filterPending);
  return (
    <button
      type="submit"
      className="action-button action-secondary"
      aria-disabled={pending}
      data-pending={pending || undefined}
    >
      {pending && (
        <LoaderCircle size={16} className="loading-spinner" aria-hidden />
      )}
      {pending ? pendingLabel : children}
    </button>
  );
}

export function OfficeFilterForm({
  action,
  children,
  ...props
}: FilterFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState(false);
  const [pending, start] = useTransition();
  const submitting = useRef(false);
  const { formRef, errors, handleSubmit, onBlur, onInput, isSubmitting } =
    useActionValidation(() => officeFilterSchema(action));
  const busy = pending || isSubmitting;

  return (
    <form
      {...props}
      ref={formRef}
      action={action}
      method="get"
      autoComplete="off"
      noValidate
      data-confirm-navigation
      aria-busy={busy}
      onBlur={onBlur}
      onInput={onInput}
      onSubmit={(event) => {
        if (event.defaultPrevented) return;
        if (busy || submitting.current) {
          event.preventDefault();
          return;
        }
        submitting.current = true;
        const form = event.currentTarget;
        const submitter = (event.nativeEvent as SubmitEvent).submitter;
        void handleSubmit(
          () => {
            setFormError(false);
            const address = new URL(action, location.origin);
            address.search = new URLSearchParams(
              Array.from(new FormData(form, submitter), ([key, value]) => [
                key,
                String(value),
              ])
            ).toString();
            start(() =>
              router.push(address.pathname + address.search + address.hash)
            );
          },
          (fields) => {
            setFormError(!focusInvalidActionField(form, fields));
          }
        )(event).finally(() => {
          submitting.current = false;
        });
      }}
    >
      <actionFieldErrors.Provider value={{ ...errors }}>
        <filterPending.Provider value={busy}>{children}</filterPending.Provider>
      </actionFieldErrors.Provider>
      {formError && (
        <p role="alert" className="action-alert">
          Сбросьте фильтры и задайте их заново.
        </p>
      )}
      <span role="status" className="sr-only">
        {pending && 'Применяем фильтры…'}
      </span>
    </form>
  );
}
