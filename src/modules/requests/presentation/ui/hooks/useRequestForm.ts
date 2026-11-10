'use client';

import { useContext, useEffect, useId, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { requestActions } from '../lib/request-state';
import { submitRequest } from '../lib/request-store';
import { requestFormSchema } from '../model/request-schema';
import type { DraftField } from '../model/request';
import { RequestContactContext } from '../model/request-contact-context';
import { useRequestDispatch, useRequestSelector } from './useRequest';

function getDraftValue(field: DraftField, value: string | number | null) {
  if (field === 'productId')
    return value === '' || value === null ? null : Number(value);
  if (field === 'topicId') return Number(value);
  return value;
}

export function useRequestForm(
  consentVersionId: number | null,
  onConsentVersionChanged: (id: number) => void
) {
  const dispatch = useRequestDispatch();
  const storedDraft = useRequestSelector((state) => state.draft);
  const nameEdited = useRequestSelector((state) => state.editedFields.name);
  const phoneEdited = useRequestSelector((state) => state.editedFields.phone);
  const contact = useContext(RequestContactContext);
  const draft = useMemo(
    () => ({
      ...storedDraft,
      name: nameEdited ? storedDraft.name : (contact?.name ?? storedDraft.name),
      phone: phoneEdited
        ? storedDraft.phone
        : (contact?.phone ?? storedDraft.phone),
    }),
    [storedDraft, nameEdited, phoneEdited, contact]
  );
  const status = useRequestSelector((state) => state.status);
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

  function getFormFieldProps(field: DraftField) {
    return { id: `${id}-${field}`, error: errors[field]?.message };
  }

  function getInputProps(field: DraftField, descriptionId?: string) {
    const { id: fieldId } = getFormFieldProps(field);
    return {
      ...register(field, {
        setValueAs: (value: string | number | null) =>
          getDraftValue(field, value),
        onChange: () =>
          dispatch(requestActions.draftChanged({ [field]: getValues(field) })),
      }),
      id: fieldId,
      'aria-invalid': Boolean(errors[field]),
      'aria-describedby':
        [descriptionId, errors[field] ? `${fieldId}-error` : undefined]
          .filter(Boolean)
          .join(' ') || undefined,
    };
  }

  const submit = handleSubmit(async (input) => {
    if (status !== 'idle' || consentVersionId === null) return;
    const currentId = await dispatch(
      submitRequest({ ...input, consentVersionId })
    );
    if (currentId !== undefined) {
      setValue('consent', false);
      onConsentVersionChanged(currentId);
    }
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
    getFormFieldProps,
    getInputProps,
    submit,
  };
}
