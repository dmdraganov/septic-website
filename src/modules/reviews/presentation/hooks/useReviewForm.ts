'use client';

import { useRequestDispatch } from '@/modules/requests/presentation/ui/hooks/useRequest';
import { requestActions } from '@/modules/requests/presentation/ui/lib/request-state';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useController, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { reviewFormSchema } from '../model/review-schema';

export function useReviewForm() {
  const dispatch = useRequestDispatch();
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    trigger,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: {
      name: '',
      avatar: null,
      model: '',
      text: '',
      consent: false,
    },
    mode: 'onTouched',
  });
  const nameInput = register('name');
  const { field: photoField } = useController({ control, name: 'avatar' });
  const [avatar, setAvatar] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success'>(
    'idle'
  );
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (status === 'success') resultHeading.current?.focus();
  }, [status]);

  useEffect(
    () => () => {
      if (pending.current) clearTimeout(pending.current);
    },
    []
  );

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

  function submitReview() {
    if (status !== 'idle' || pending.current) return;
    setStatus('submitting');

    // UI prototype only. Replace the delay with a backend request
    // including the selected photo; clear input after confirmed storage.
    pending.current = setTimeout(() => {
      pending.current = null;
      reset();
      setAvatar('');
      dispatch(requestActions.extraDirtyChanged(false));
      setStatus('success');
    }, 800);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    return handleSubmit(submitReview)(event);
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
    register,
    nameInput,
    avatar,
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
    status,
    isSubmitting: status === 'submitting' || isSubmitting,
    resultHeading,
    submit,
  };
}
