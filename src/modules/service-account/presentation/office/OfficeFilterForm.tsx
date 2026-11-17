'use client';

import { useState, useTransition, type ComponentProps } from 'react';
import { useRouter } from 'next/navigation';
import {
  actionFieldErrors,
  focusInvalidActionField,
  useActionValidation,
} from '@/shared/presentation/components/forms/use-action-validation';
import { officeFilterSchema } from './search-params';

export function OfficeFilterForm({
  action,
  children,
  ...props
}: Omit<ComponentProps<'form'>, 'action' | 'method' | 'onSubmit'> & {
  action: string;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState(false);
  const [pending, start] = useTransition();
  const { formRef, errors, handleSubmit, onBlur, onInput } =
    useActionValidation(() => officeFilterSchema(action));

  return (
    <form
      {...props}
      ref={formRef}
      action={action}
      method="get"
      noValidate
      aria-busy={pending}
      onBlur={onBlur}
      onInput={onInput}
      onSubmit={(event) => {
        if (event.defaultPrevented) return;
        if (pending) {
          event.preventDefault();
          return;
        }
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
        )(event);
      }}
    >
      <actionFieldErrors.Provider value={{ ...errors }}>
        {children}
      </actionFieldErrors.Provider>
      {formError && (
        <p role="alert" className="action-alert">
          Сбросьте фильтры и задайте их заново.
        </p>
      )}
      {pending && (
        <span role="status" className="sr-only">
          Применяем фильтры…
        </span>
      )}
    </form>
  );
}
