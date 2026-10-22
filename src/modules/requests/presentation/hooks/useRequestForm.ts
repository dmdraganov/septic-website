'use client';

import { useEffect, useId, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { requestFormSchema } from '../model/request-schema';
import type { DraftField } from '../model/request';
import { useRequest } from './useRequest';

export function useRequestForm() {
  const { draft, setDraft, status, submitRequest } = useRequest();
  const id = useId();
  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors, touchedFields, isSubmitted, isSubmitting },
  } = useForm({
    resolver: zodResolver(requestFormSchema),
    defaultValues: { ...draft, consent: false },
    mode: 'onTouched',
  });

  // Sync the shared draft without resetting local consent or validation state.
  useEffect(() => {
    for (const field of Object.keys(draft) as DraftField[]) {
      if (getValues(field) !== draft[field]) {
        setValue(field, draft[field], {
          shouldValidate: Boolean(touchedFields[field]) || isSubmitted,
        });
      }
    }
  }, [draft, getValues, setValue, touchedFields, isSubmitted]);

  function getFieldProps(field: DraftField, descriptionId?: string) {
    const fieldId = `${id}-${field}`;
    return {
      ...register(field, {
        onChange: (
          event: ChangeEvent<
            HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
          >
        ) => {
          setDraft({ ...draft, [field]: event.target.value }, field);
        },
      }),
      id: fieldId,
      'aria-invalid': Boolean(errors[field]),
      'aria-describedby':
        [descriptionId, errors[field] ? `${fieldId}-error` : undefined]
          .filter(Boolean)
          .join(' ') || undefined,
    };
  }

  const submit = handleSubmit(() => {
    if (status === 'idle') submitRequest();
  });

  return {
    id,
    errors,
    register,
    validationMessage: Object.values(errors)
      .map((error) => error?.message)
      .filter(Boolean)
      .join(' '),
    isSubmitting: status === 'submitting' || isSubmitting,
    getFieldProps,
    submit,
  };
}
