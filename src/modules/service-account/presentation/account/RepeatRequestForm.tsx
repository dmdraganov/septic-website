'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import z from 'zod';
import { authPageHref } from '@/modules/auth/presentation/return-to';
import { ConsentField } from '@/modules/legal-documents/presentation/components/ConsentField';
import { useConsentVersion } from '@/modules/legal-documents/presentation/hooks/useConsentVersion';
import { useRequestDispatch } from '@/modules/requests/presentation/ui/hooks/useRequest';
import { requestActions } from '@/modules/requests/presentation/ui/lib/request-state';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { FormResult } from '@/shared/presentation/components/forms/FormResult';
import { SubmitButton } from '@/shared/presentation/components/forms/SubmitButton';
import { accountSections } from '@/shared/presentation/data/account-sections';
import {
  readSessionValue,
  writeSessionValue,
} from '@/shared/presentation/lib/session-storage';
import { repeatRequestSchema } from '../../domain/repeat-request';
import { createRepeatRequestAction } from './actions';
import styles from './service-dashboard.module.css';

type EquipmentOption = {
  id: number;
  name: string;
  locality: string;
  address: string;
};

const draftSchema = z.object({
  equipmentId: z.int().positive(),
  name: z.string(),
  phone: z.string(),
  locality: z.string(),
  address: z.string(),
  text: z.string(),
  submissionId: z.uuid().nullable(),
  expiresAt: z.number(),
});

export function RepeatRequestForm({
  equipment,
  selected,
  userId,
  returnTo,
  name,
  phone,
}: {
  equipment: EquipmentOption[];
  selected: EquipmentOption;
  userId: number;
  returnTo: string;
  name: string;
  phone: string;
}) {
  const id = useId();
  const router = useRouter();
  const dispatch = useRequestDispatch();
  const { consentVersionId, setConsentVersionId, failed, retry } =
    useConsentVersion();
  const [created, setCreated] = useState<number | null>(null);
  const [failure, setFailure] = useState('');
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [draftUnavailable, setDraftUnavailable] = useState(false);
  const draftKey = `service-request:draft:${userId}:${returnTo}`;
  const submission = useRef<string | null>(null);
  const busy = useRef(false);
  const successHeading = useRef<HTMLHeadingElement>(null);
  const {
    register,
    handleSubmit,
    getValues,
    reset,
    setValue,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    resolver: zodResolver(repeatRequestSchema),
    mode: 'onTouched',
    defaultValues: {
      equipmentId: selected.id,
      name,
      phone,
      locality: selected.locality,
      address: selected.address,
      text: '',
      consent: false,
    },
  });

  useEffect(() => {
    const raw = readSessionValue(draftKey);
    if (!raw) return;
    writeSessionValue(draftKey, null);
    try {
      const result = draftSchema.safeParse(JSON.parse(raw));
      if (!result.success) return;
      const { expiresAt, submissionId, ...values } = result.data;
      if (
        expiresAt <= Date.now() ||
        !equipment.some(({ id }) => id === values.equipmentId)
      ) {
        return;
      }
      submission.current = submissionId;
      reset({ ...values, consent: false }, { keepDefaultValues: true });
    } catch {
      // Ignore an unreadable draft.
    }
  }, [draftKey, equipment, reset]);

  useEffect(() => {
    dispatch(requestActions.extraDirtyChanged(isDirty && created === null));
    return () => {
      dispatch(requestActions.extraDirtyChanged(false));
    };
  }, [created, dispatch, isDirty]);

  useEffect(() => {
    if (created !== null) successHeading.current?.focus();
  }, [created]);

  function signInAgain() {
    const { equipmentId, name, phone, locality, address, text } = getValues();
    if (
      draftUnavailable ||
      writeSessionValue(
        draftKey,
        JSON.stringify({
          equipmentId,
          name,
          phone,
          locality,
          address,
          text,
          submissionId: submission.current,
          expiresAt: Date.now() + 60 * 60_000,
        })
      )
    ) {
      router.push(authPageHref('/login', returnTo));
      return;
    }
    setDraftUnavailable(true);
    setFailure(
      'Не удалось сохранить черновик. Скопируйте данные перед входом.'
    );
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    if (needsSignIn) {
      event.preventDefault();
      return;
    }
    return handleSubmit(async (values) => {
      if (!consentVersionId || busy.current) return;
      busy.current = true;
      setFailure('');
      try {
        submission.current ??= crypto.randomUUID();
        const result = await createRepeatRequestAction({
          ...values,
          consentVersionId,
          submissionId: submission.current,
        });
        if (result.ok) {
          dispatch(requestActions.extraDirtyChanged(false));
          setCreated(result.id);
          return;
        }
        if ('consentVersionId' in result && result.consentVersionId) {
          setValue('consent', false);
          setConsentVersionId(result.consentVersionId);
        }
        if ('unauthenticated' in result) setNeedsSignIn(true);
        setFailure(result.message);
      } catch {
        setFailure('Не удалось отправить заявку. Попробуйте ещё раз.');
      } finally {
        busy.current = false;
      }
    })(event);
  }

  if (created !== null) {
    return (
      <FormResult
        heading="h2"
        title="Заявка отправлена"
        headingRef={successHeading}
        announce
      >
        <p>
          Заявка № {created} появилась в личном кабинете. Мы свяжемся с вами,
          чтобы согласовать визит.
        </p>
        <Link
          className="button wide"
          href={`${accountSections.requests.href}#request-${created}`}
        >
          К моим обращениям
        </Link>
        <Link className="text-button" href="/">
          Вернуться на сайт
        </Link>
      </FormResult>
    );
  }

  const labels = {
    name: 'Ваше имя',
    phone: 'Телефон',
    locality: 'Населённый пункт',
    address: 'Адрес',
  } as const;
  function contactField(key: keyof typeof labels) {
    const error = errors[key]?.message;
    const fieldId = `${id}-${key}`;
    return (
      <FormField
        id={fieldId}
        label={`${labels[key]} *`}
        error={error}
        errorRole="alert"
      >
        <input
          id={fieldId}
          {...register(key)}
          required
          type={key === 'phone' ? 'tel' : 'text'}
          autoComplete={
            {
              name: 'given-name',
              phone: 'tel',
              locality: 'address-level2',
              address: 'street-address',
            }[key]
          }
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${fieldId}-error` : undefined}
        />
      </FormField>
    );
  }

  return (
    <form
      className="request-form"
      noValidate
      onSubmit={submit}
      aria-busy={isSubmitting}
    >
      {failure && (
        <p className="field-error" role="alert">
          {failure}
        </p>
      )}
      <fieldset className="request-fields" disabled={isSubmitting}>
        {equipment.length === 1 ? (
          <div className={styles.selectedEquipment}>
            <input
              type="hidden"
              {...register('equipmentId', { valueAsNumber: true })}
            />
            <span className="caption">Оборудование</span>
            <strong>{selected.name}</strong>
            <p>
              {selected.locality}, {selected.address}
            </p>
          </div>
        ) : (
          <FormField
            id={`${id}-equipment`}
            label="Оборудование *"
            error={errors.equipmentId?.message}
          >
            <select
              id={`${id}-equipment`}
              required
              {...register('equipmentId', {
                valueAsNumber: true,
                onChange: (event) => {
                  const item = equipment.find(
                    ({ id }) => id === Number(event.target.value)
                  );
                  if (item) {
                    setValue('locality', item.locality, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                    setValue('address', item.address, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }
                },
              })}
              aria-invalid={Boolean(errors.equipmentId)}
              aria-describedby={
                errors.equipmentId ? `${id}-equipment-error` : undefined
              }
            >
              {equipment.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}, {item.address}
                </option>
              ))}
            </select>
          </FormField>
        )}
        <div className={styles.formGroup}>
          <h2>Контакты для визита</h2>
          <div className="form-grid">
            {contactField('name')}
            {contactField('phone')}
          </div>
        </div>
        <div className={styles.formGroup}>
          <h2>Адрес оборудования</h2>
          <div className="form-grid">
            {contactField('locality')}
            {contactField('address')}
          </div>
        </div>
        <FormField
          id={`${id}-text`}
          label="Что нужно сделать? *"
          error={errors.text?.message}
          errorRole="alert"
        >
          <textarea
            id={`${id}-text`}
            {...register('text')}
            required
            rows={4}
            maxLength={255}
            placeholder="Например, провести плановое обслуживание"
            aria-invalid={Boolean(errors.text)}
            aria-describedby={`${id}-text-help${errors.text ? ` ${id}-text-error` : ''}`}
          />
          <span id={`${id}-text-help`} className="caption">
            До 255 символов
          </span>
        </FormField>
        <ConsentField
          purpose="для обработки заявки на обслуживание"
          {...register('consent')}
          error={errors.consent?.message}
          disabled={consentVersionId === null}
        />
        {failed && (
          <div>
            <p className="field-error" role="alert">
              Не удалось загрузить согласие.
            </p>
            <button className="text-button" type="button" onClick={retry}>
              Повторить загрузку
            </button>
          </div>
        )}
        {needsSignIn ? (
          <button className="button" type="button" onClick={signInAgain}>
            {draftUnavailable ? 'Войти без черновика' : 'Войти снова'}
          </button>
        ) : (
          <SubmitButton
            submitting={isSubmitting}
            disabled={consentVersionId === null}
          >
            Отправить заявку
          </SubmitButton>
        )}
      </fieldset>
    </form>
  );
}
