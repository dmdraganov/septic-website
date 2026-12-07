'use client';

import {
  useContext,
  useId,
  useState,
  type ChangeEvent,
  type ContextType,
  type SyntheticEvent,
} from 'react';
import { flattenError } from 'zod';
import { formatPhoneInput } from '@/shared/presentation/lib/phone-input';
import { requestActions, type RequestState } from '../lib/request-state';
import { submitRequest } from '../lib/request-store';
import { requestFormSchema } from '../model/request-schema';
import type {
  DraftField,
  RequestDraft,
  RequestFormInput,
} from '../model/request';
import { RequestContactContext } from '../model/request-contact-context';
import { useRequestSelector, useRequestStore } from './useRequest';

type Field = keyof RequestFormInput;
type DraftControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function displayDraft(
  { draft, editedFields }: Pick<RequestState, 'draft' | 'editedFields'>,
  contact: ContextType<typeof RequestContactContext>
): RequestDraft {
  return {
    ...draft,
    name: editedFields.name ? draft.name : (contact?.name ?? draft.name),
    phone: editedFields.phone ? draft.phone : (contact?.phone ?? draft.phone),
  };
}

function getDraftValue(field: DraftField, value: string) {
  if (field === 'productId') return value === '' ? null : Number(value);
  if (field === 'topicId') return Number(value);
  return value;
}

export function useRequestForm(
  consentVersionId: number | null,
  onConsentVersionChanged: (id: number) => void
) {
  const store = useRequestStore();
  const storedDraft = useRequestSelector((state) => state.draft);
  const editedFields = useRequestSelector((state) => state.editedFields);
  const status = useRequestSelector((state) => state.status);
  const contact = useContext(RequestContactContext);
  const draft = displayDraft({ draft: storedDraft, editedFields }, contact);
  const id = useId();
  const [consent, setConsent] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<Field, true>>>({});
  const [submitted, setSubmitted] = useState(false);
  const validation = requestFormSchema.safeParse({ ...draft, consent });
  const messages = validation.success
    ? {}
    : flattenError(validation.error).fieldErrors;

  function markTouched(field: Field) {
    setTouched((current) =>
      current[field] ? current : { ...current, [field]: true }
    );
  }

  function errorFor(field: Field) {
    if (submitted || touched[field]) return messages[field]?.[0];
  }

  function getFormFieldProps(field: DraftField) {
    return { id: `${id}-${field}`, error: errorFor(field) };
  }

  function getInputProps(field: DraftField, descriptionId?: string) {
    const { id: fieldId, error } = getFormFieldProps(field);
    return {
      id: fieldId,
      name: field,
      value: draft[field] ?? '',
      onChange: (event: SyntheticEvent<DraftControl>) =>
        store.dispatch(
          requestActions.draftChanged({
            [field]: getDraftValue(field, event.currentTarget.value),
          })
        ),
      onBlur: () => markTouched(field),
      'aria-invalid': Boolean(error),
      'aria-describedby':
        [descriptionId, error ? `${fieldId}-error` : undefined]
          .filter(Boolean)
          .join(' ') || undefined,
    };
  }

  async function submit(form: HTMLFormElement) {
    const state = store.getState();
    if (state.status !== 'idle' || consentVersionId === null) return;
    const latestDraft = displayDraft(state, contact);
    const autofilled: Partial<RequestDraft> = {};
    for (const field of ['name', 'phone', 'locality'] as const) {
      const control = form.elements.namedItem(field);
      // Some autofill changes arrive without an input event. A newer store value wins.
      if (
        latestDraft[field] !== draft[field] ||
        !control ||
        !('value' in control)
      )
        continue;
      const value = control.value;
      if (value !== draft[field]) {
        autofilled[field] =
          field === 'phone' ? formatPhoneInput(value) || value : value;
      }
    }
    if (Object.keys(autofilled).length)
      store.dispatch(requestActions.draftChanged(autofilled));

    const checkbox = form.elements.namedItem('consent');
    const accepted = Boolean(
      checkbox && 'checked' in checkbox && checkbox.checked
    );
    setConsent(accepted);
    setSubmitted(true);
    const result = requestFormSchema.safeParse({
      ...latestDraft,
      ...autofilled,
      consent: accepted,
    });
    if (!result.success) {
      const field = result.error.issues[0]?.path[0];
      const control =
        typeof field === 'string' && form.elements.namedItem(field);
      if (
        control &&
        'focus' in control &&
        typeof control.focus === 'function'
      ) {
        control.focus();
      }
      return;
    }

    const currentId = await store.dispatch(
      submitRequest({ ...result.data, consentVersionId })
    );
    if (currentId !== undefined) {
      if (checkbox && 'checked' in checkbox) checkbox.checked = false;
      setConsent(false);
      onConsentVersionChanged(currentId);
    }
  }

  return {
    id,
    consentProps: {
      checked: consent,
      error: errorFor('consent'),
      onBlur: () => markTouched('consent'),
      onChange: (event: ChangeEvent<HTMLInputElement>) =>
        setConsent(event.currentTarget.checked),
    },
    validationMessage: Object.keys(messages)
      .map((field) => errorFor(field as Field))
      .filter(Boolean)
      .join(' '),
    isSubmitting: status === 'submitting',
    getFormFieldProps,
    getInputProps,
    submit,
  };
}
