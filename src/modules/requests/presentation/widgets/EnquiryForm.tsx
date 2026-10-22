'use client';

import { ModelSelect } from '@/modules/products/presentation/components/ModelSelect';
import { useEnquiry } from '../hooks/useEnquiry';
import { ConsentField } from '@/shared/presentation/components/forms/ConsentField';
import { FormFeedback } from '@/shared/presentation/components/forms/FormFeedback';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { FormResult } from '@/shared/presentation/components/forms/FormResult';
import { SubmitButton } from '@/shared/presentation/components/forms/SubmitButton';
import { useEffect, useId, useRef, useState } from 'react';
import { topics } from '../data/topics';
import { validateDraft } from '../lib/validation';
import { type Draft } from '../model/enquiry';

export function EnquiryForm({ inDialog = false }: { inDialog?: boolean }) {
  const { resetVersion } = useEnquiry();
  return <EnquiryFields key={resetVersion} inDialog={inDialog} />;
}

export function EnquiryFields({ inDialog }: { inDialog: boolean }) {
  const { draft, setDraft, complete, status, submitEnquiry } = useEnquiry();
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState('');
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof Draft, string>>>(
    {}
  );
  const [touched, setTouched] = useState<Set<keyof Draft>>(new Set());
  const [validationMessage, setValidationMessage] = useState('');
  const resultHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (status === 'success') resultHeading.current?.focus();
  }, [status]);
  function change(key: keyof Draft, value: string) {
    const next = { ...draft, [key]: value };
    setDraft(next);
    if (touched.has(key)) {
      const error = validateDraft(next)[key];
      setErrors((current) => ({ ...current, [key]: error }));
      setValidationMessage(error ?? '');
    }
  }
  function blur(key: keyof Draft) {
    if (!draft[key] && !touched.has(key)) return;
    setTouched((current) => new Set(current).add(key));
    const error = validateDraft(draft)[key];
    setErrors((current) => ({ ...current, [key]: error }));
    setValidationMessage(error ?? '');
  }
  if (status === 'success') {
    return (
      <FormResult
        title="Заявка отправлена"
        heading={inDialog ? 'h2' : 'h3'}
        headingRef={resultHeading}
        announce
      >
        <p>Мы свяжемся с вами по указанному телефону и обсудим вашу задачу.</p>
        <button
          className="button wide"
          onClick={() => {
            complete();
            if (!inDialog)
              requestAnimationFrame(() =>
                document
                  .getElementById('main-content')
                  ?.focus({ preventScroll: true })
              );
          }}
        >
          Вернуться на сайт
        </button>
      </FormResult>
    );
  }
  function inputProps(key: keyof Draft) {
    return {
      id: `${id}-${key}`,
      name: key,
      value: draft[key],
      onChange: (
        event: React.ChangeEvent<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >
      ) => change(key, event.target.value),
      onBlur: () => blur(key),
      'aria-invalid': Boolean(errors[key]),
      'aria-describedby':
        [
          key === 'town' ? `${id}-town-help` : '',
          errors[key] ? `${id}-${key}-error` : '',
        ]
          .filter(Boolean)
          .join(' ') || undefined,
    };
  }
  return (
    <form
      ref={form}
      className="enquiry-form"
      noValidate
      aria-busy={status === 'submitting'}
      onSubmit={(event) => {
        event.preventDefault();
        if (status !== 'idle') return;
        setValidationMessage('');
        const checked = validateDraft(draft);
        setConsentError(
          consent ? '' : 'Дайте согласие на обработку персональных данных'
        );
        setErrors(checked);
        setTouched(new Set(Object.keys(draft) as (keyof Draft)[]));
        const first = Object.keys(checked)[0];
        if (first) {
          form.current
            ?.querySelector<HTMLElement>(`[name="${first}"]`)
            ?.focus();
          return;
        }
        if (!consent) {
          form.current?.querySelector<HTMLElement>('[name="consent"]')?.focus();
          return;
        }
        submitEnquiry();
      }}
    >
      <FormFeedback message={validationMessage} />
      <fieldset className="enquiry-fields" disabled={status === 'submitting'}>
        <div className="form-grid">
          <FormField id={`${id}-name`} label="Ваше имя *" error={errors.name}>
            <input
              {...inputProps('name')}
              autoComplete="given-name"
              placeholder="Например, Александр…"
              required
            />
          </FormField>
          <FormField id={`${id}-phone`} label="Телефон *" error={errors.phone}>
            <input
              {...inputProps('phone')}
              type="tel"
              autoComplete="tel"
              placeholder="+7 999 123 45 67…"
              required
            />
          </FormField>
        </div>
        <FormField
          id={`${id}-town`}
          label="Населённый пункт *"
          error={errors.town}
        >
          <input
            {...inputProps('town')}
            autoComplete="address-level2"
            placeholder="Например, Истра…"
            required
          />
          <span id={`${id}-town-help`} className="caption">
            Где планируется установка или обслуживание
          </span>
        </FormField>
        <FormField
          id={`${id}-topic`}
          label="Тема обращения *"
          error={errors.topic}
        >
          <select {...inputProps('topic')} required>
            {topics.map((topic) => (
              <option key={topic}>{topic}</option>
            ))}
          </select>
        </FormField>
        <FormField id={`${id}-model`} label="Модель">
          <ModelSelect {...inputProps('model')} />
        </FormField>
        <FormField id={`${id}-comment`} label="Комментарий">
          <textarea
            {...inputProps('comment')}
            placeholder="Например, дом для 4 человек, проживание по выходным…"
            autoComplete="off"
            rows={4}
          />
        </FormField>
        <ConsentField
          checked={consent}
          onChange={(checked) => {
            setConsent(checked);
            if (checked) setConsentError('');
          }}
          error={consentError}
        />
        <SubmitButton submitting={status === 'submitting'}>
          Отправить заявку
        </SubmitButton>
      </fieldset>
    </form>
  );
}
