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
import {
  actionFieldErrors,
  focusInvalidActionField,
  useActionValidation,
  type ActionValidator,
} from './use-action-validation';

type Props = Omit<ComponentProps<'form'>, 'action' | 'method' | 'onSubmit'> & {
  action: string;
  validate?: ActionValidator;
  validateOnBlur?: boolean;
  preserveScroll?: boolean;
  onApplied?: () => void;
  formHref?: (data: FormData) => string;
  pendingLabel?: string;
};

const FilterPending = createContext(false);

export function useFilterPending() {
  return useContext(FilterPending);
}

export function FilterForm({
  action,
  children,
  validate,
  validateOnBlur = true,
  preserveScroll,
  onApplied,
  formHref,
  pendingLabel,
  ...props
}: Props) {
  const router = useRouter();
  const [formError, setFormError] = useState(false);
  const [pending, start] = useTransition();
  const submitting = useRef(false);
  const { formRef, errors, handleSubmit, onBlur, onInput, isSubmitting } =
    useActionValidation(validate);
  const busy = pending || isSubmitting;

  return (
    <form
      {...props}
      ref={formRef}
      action={action}
      method="get"
      autoComplete="off"
      noValidate
      aria-busy={busy}
      onBlur={validateOnBlur ? onBlur : undefined}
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
            const data = new FormData(form, submitter);
            const href = formHref
              ? formHref(data)
              : filterFormHref(action, data);
            start(() => router.push(href, { scroll: !preserveScroll }));
            onApplied?.();
          },
          (fields) => setFormError(!focusInvalidActionField(form, fields))
        )(event).finally(() => {
          submitting.current = false;
        });
      }}
    >
      <actionFieldErrors.Provider value={{ ...errors }}>
        <FilterPending.Provider value={busy}>{children}</FilterPending.Provider>
      </actionFieldErrors.Provider>
      {formError ? (
        <p role="alert" className="field-error">
          Сбросьте фильтры и задайте их заново.
        </p>
      ) : null}
      {pendingLabel ? (
        <span role="status" className="sr-only">
          {pending && pendingLabel}
        </span>
      ) : null}
    </form>
  );
}

function filterFormHref(action: string, data: FormData) {
  const address = new URL(action, location.origin);
  address.search = new URLSearchParams(
    Array.from(data, ([key, value]) => [key, String(value)])
  ).toString();
  return address.pathname + address.search + address.hash;
}
