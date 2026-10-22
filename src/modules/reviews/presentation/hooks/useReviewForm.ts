'use client';

import { useEnquiry } from '@/modules/requests/presentation/hooks/useEnquiry';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { validateReview, validateReviewPhoto } from '../lib/validation';

export function useReviewForm() {
  const { setExtraDirty } = useEnquiry();
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [model, setModel] = useState('');
  const [avatar, setAvatar] = useState('');
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState('');
  const [errors, setErrors] = useState({ name: '', avatar: '', text: '' });
  const [touched, setTouched] = useState<Set<'name' | 'text'>>(new Set());
  const [validationMessage, setValidationMessage] = useState('');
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
  function checkText(key: 'name' | 'text', value: string) {
    const error = validateReview({ name, text, avatar, [key]: value })[key];
    setErrors((current) => ({ ...current, [key]: error }));
    setValidationMessage(error);
  }
  function changeText(key: 'name' | 'text', value: string) {
    if (key === 'name') setName(value);
    else setText(value);
    if (touched.has(key)) checkText(key, value);
  }
  function blurText(key: 'name' | 'text', value: string) {
    if (!value && !touched.has(key)) return;
    setTouched((current) => new Set(current).add(key));
    checkText(key, value);
  }
  useEffect(() => {
    setExtraDirty(Boolean(name || text || model || avatar));
    return () => setExtraDirty(false);
  }, [name, text, model, avatar, setExtraDirty]);
  useEffect(
    () => () => {
      if (avatar) URL.revokeObjectURL(avatar);
    },
    [avatar]
  );
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status !== 'idle' || pending.current) return;
    setTouched(new Set(['name', 'text']));
    setValidationMessage('');
    const next = validateReview({ name, text, avatar });
    setConsentError(
      consent ? '' : 'Дайте согласие на обработку персональных данных'
    );
    if (errors.avatar && !avatar) next.avatar = errors.avatar;
    setErrors(next);
    if (next.name || next.avatar || next.text) {
      event.currentTarget
        .querySelector<HTMLElement>(
          next.name
            ? '[name="review-name"]'
            : next.avatar
              ? '[name="review-avatar"]'
              : '[name="review-text"]'
        )
        ?.focus();
      return;
    }
    if (!consent) {
      event.currentTarget
        .querySelector<HTMLElement>('[name="consent"]')
        ?.focus();
      return;
    }
    setStatus('submitting');
    // UI prototype only. Replace the delay with a backend request
    // including the selected photo; clear input after confirmed storage.
    pending.current = setTimeout(() => {
      pending.current = null;
      setName('');
      setText('');
      setModel('');
      setAvatar('');
      setConsent(false);
      setConsentError('');
      setErrors({ name: '', avatar: '', text: '' });
      setTouched(new Set());
      setValidationMessage('');
      setExtraDirty(false);
      setStatus('success');
    }, 800);
  };
  const changePhoto = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const error = validateReviewPhoto(file);
    setErrors((current) => ({ ...current, avatar: error }));
    if (error) {
      setAvatar('');
      event.target.value = '';
      return;
    }
    setAvatar(URL.createObjectURL(file));
  };
  const changeConsent = (checked: boolean) => {
    setConsent(checked);
    if (checked) setConsentError('');
  };
  return {
    name,
    text,
    model,
    avatar,
    consent,
    consentError,
    errors,
    validationMessage,
    status,
    resultHeading,
    changeText,
    blurText,
    setModel,
    submit,
    changePhoto,
    changeConsent,
  };
}
