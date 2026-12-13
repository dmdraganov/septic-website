'use client';

import { useRequestDispatch } from '@/modules/requests/presentation/ui/hooks/useRequest';
import { requestActions } from '@/modules/requests/presentation/ui/lib/request-state';
import { useConsentVersion } from '@/modules/legal-documents/presentation/hooks/useConsentVersion';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useController, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createReviewFormSchema } from '../model/review-schema';
import { reviewConsentVersion } from '../../domain/review-consent';

import type { ReviewSource } from '../../domain/review-source';

const submissionFailure = 'Не удалось отправить отзыв. Попробуйте ещё раз.';

export function useReviewForm(
  source: ReviewSource,
  {
    name,
    email,
    fullName,
    avatarPath,
  }: {
    name: string;
    email: string;
    fullName: string;
    avatarPath: string | null;
  },
  initialPublicationDocumentId: number | null
) {
  const dispatch = useRequestDispatch();
  const [profileAvatar, setProfileAvatar] = useState(avatarPath);
  const [publicationDocumentId, setPublicationDocumentId] = useState(
    initialPublicationDocumentId
  );
  const { consentVersionId, setConsentVersionId, consentStatus, retry } =
    useConsentVersion();
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    trigger,
    clearErrors,
    reset,
    formState: { errors, isDirty, isSubmitting, submitCount },
  } = useForm({
    resolver: zodResolver(createReviewFormSchema(profileAvatar !== null)),
    defaultValues: {
      name,
      avatar: null,
      text: '',
      consent: false,
      publicationConsent: false,
      publication: { fullName, email },
    },
    mode: 'onTouched',
    shouldFocusError: false,
  });
  const nameInput = register('name');
  const { field: photoField } = useController({ control, name: 'avatar' });
  const [avatar, setAvatar] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const submission = useRef<{ id: string; fields: string; file?: File } | null>(
    null
  );
  const pending = useRef(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!submitCount || isSubmitting) return;
    const invalid = form.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]:enabled'
    );
    invalid?.focus({ preventScroll: true });
    invalid?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [submitCount, isSubmitting]);

  useEffect(() => {
    if (submitted) resultHeading.current?.focus();
  }, [submitted]);

  useEffect(() => {
    dispatch(requestActions.extraDirtyChanged(isDirty));
    return () => {
      dispatch(requestActions.extraDirtyChanged(false));
    };
  }, [isDirty, dispatch]);

  useEffect(
    () => () => {
      if (avatar) URL.revokeObjectURL(avatar);
    },
    [avatar]
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    return handleSubmit(async (input) => {
      if (
        submitted ||
        pending.current ||
        consentVersionId === null ||
        publicationDocumentId === null
      )
        return;
      pending.current = true;
      setSubmissionError('');

      const body = new FormData();
      if ('token' in source) body.set('token', source.token);
      else body.set('requestId', String(source.requestId));
      body.set('name', input.name);
      body.set('expectedAvatarPath', profileAvatar ?? '');
      if (!profileAvatar && input.avatar) body.set('avatar', input.avatar);
      body.set('text', input.text);
      body.set('consent', String(input.consent));
      body.set('consentVersionId', String(consentVersionId));
      body.set('publicationConsent', String(input.publicationConsent));
      body.set('publicationConsentVersion', reviewConsentVersion);
      body.set('publicationConsentDocumentId', String(publicationDocumentId));
      body.set('publicationFullName', input.publication.fullName);
      body.set('publicationEmail', input.publication.email);
      const file = !profileAvatar && input.avatar ? input.avatar : undefined;
      const fields = JSON.stringify([
        source,
        input.name,
        input.text,
        profileAvatar,
        consentVersionId,
        publicationDocumentId,
        input.publication,
      ]);
      if (
        submission.current?.fields !== fields ||
        submission.current.file !== file
      )
        submission.current = { id: crypto.randomUUID(), fields, file };
      body.set('submissionId', submission.current.id);

      try {
        const response = await fetch('/api/reviews', {
          method: 'POST',
          body,
          signal: AbortSignal.timeout(15_000),
        });
        if (response.status !== 201) {
          const {
            error,
            currentConsentVersionId,
            currentPublicationConsentDocumentId,
            currentAvatarPath,
          } = await response.json();
          if (
            response.status === 409 &&
            Number.isSafeInteger(currentConsentVersionId)
          ) {
            setConsentVersionId(currentConsentVersionId);
            setValue('consent', false);
          }
          if (
            (response.status === 409 &&
              Number.isSafeInteger(currentPublicationConsentDocumentId)) ||
            (response.status === 503 &&
              currentPublicationConsentDocumentId === null)
          ) {
            setPublicationDocumentId(currentPublicationConsentDocumentId);
            setValue('publicationConsent', false);
          }
          if (
            response.status === 409 &&
            (currentAvatarPath === null ||
              typeof currentAvatarPath === 'string')
          ) {
            setProfileAvatar(currentAvatarPath);
            if (currentAvatarPath) {
              setValue('avatar', null);
              clearErrors('avatar');
              setAvatar('');
            }
          }
          setSubmissionError(
            typeof error === 'string' ? error : submissionFailure
          );
          return;
        }
        reset();
        submission.current = null;
        setAvatar('');
        dispatch(requestActions.extraDirtyChanged(false));
        setSubmitted(true);
      } catch {
        setSubmissionError(submissionFailure);
      } finally {
        pending.current = false;
      }
    })(event);
  }

  async function changePhoto(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;

    setValue('avatar', file, { shouldDirty: true, shouldTouch: true });
    const valid = await trigger('avatar');
    if (getValues('avatar') !== file) return;

    setAvatar(valid ? URL.createObjectURL(file) : '');
    if (!valid) input.value = '';
  }

  return {
    form,
    register,
    nameInput,
    avatar,
    profileAvatar,
    photoInput: {
      name: photoField.name,
      ref: photoField.ref,
      onBlur: photoField.onBlur,
      onChange: changePhoto,
    },
    errors,
    validationMessage: [errors.name?.message, errors.text?.message]
      .filter(Boolean)
      .join(' '),
    submitted,
    submissionError,
    isSubmitting,
    consentVersionId,
    consentStatus,
    publicationDocumentId,
    retryConsent: retry,
    resultHeading,
    submit,
  };
}
