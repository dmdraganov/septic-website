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
import {
  repeatRequestData,
  repeatRequestSchema,
} from '../../domain/repeat-request';
import { checkRepeatRequestAction, createRepeatRequestAction } from './actions';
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

const attemptSchema = z.object({
  id: z.uuid(),
  fingerprint: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .nullable(),
  expiresAt: z.number(),
});

const unknownSubmission =
  'Не удалось подтвердить отправку. Попробуйте отправить те же данные ещё раз.';

async function requestFingerprint(
  input: Parameters<typeof repeatRequestData>[0]
) {
  const data = new TextEncoder().encode(
    JSON.stringify(repeatRequestData(input))
  );
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
}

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
  const { consentVersionId, setConsentVersionId, consentStatus, retry } =
    useConsentVersion();
  const [created, setCreated] = useState<number | null>(null);
  const [failure, setFailure] = useState('');
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [draftUnavailable, setDraftUnavailable] = useState(false);
  const [recovery, setRecovery] = useState<{
    existingId?: number;
    checked?: boolean;
  } | null>(null);
  const [checking, setChecking] = useState(false);
  const draftKey = `service-request:draft:${userId}:${returnTo}`;
  const attemptKey = `service-request:attempt:${userId}:${returnTo}`;
  const restoredDraftKey = useRef<string | null>(null);
  const submission = useRef<{ id: string; fingerprint: string | null } | null>(
    null
  );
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
    if (restoredDraftKey.current === draftKey) return;
    restoredDraftKey.current = draftKey;
    submission.current = null;
    const savedAttempt = readSessionValue(attemptKey);
    if (savedAttempt) {
      try {
        const result = attemptSchema.safeParse(JSON.parse(savedAttempt));
        if (result.success && result.data.expiresAt > Date.now()) {
          submission.current = result.data;
        } else {
          writeSessionValue(attemptKey, null);
        }
      } catch {
        writeSessionValue(attemptKey, null);
      }
    }

    const raw = readSessionValue(draftKey);
    if (!raw) return;
    writeSessionValue(draftKey, null);
    try {
      const result = draftSchema.safeParse(JSON.parse(raw));
      if (!result.success || result.data.expiresAt <= Date.now()) return;
      const {
        equipmentId,
        name,
        phone,
        locality,
        address,
        text,
        submissionId,
      } = result.data;
      if (submissionId && !submission.current)
        submission.current = { id: submissionId, fingerprint: null };
      if (equipment.some(({ id }) => id === equipmentId))
        reset(
          { equipmentId, name, phone, locality, address, text, consent: false },
          { keepDefaultValues: true }
        );
    } catch {
      // Ignore an unreadable draft.
    }
  }, [attemptKey, draftKey, equipment, reset]);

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
          submissionId: submission.current?.id ?? null,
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

  async function send(
    values: z.output<typeof repeatRequestSchema>,
    startNew: boolean
  ) {
    if (!consentVersionId || busy.current || needsSignIn) return;
    busy.current = true;
    setFailure('');
    try {
      const input = { ...values, consentVersionId };
      const fingerprint = await requestFingerprint(input);
      if (startNew) {
        submission.current = null;
        setRecovery(null);
      }
      if (
        submission.current &&
        submission.current.fingerprint !== fingerprint
      ) {
        setRecovery((current) => current ?? {});
        return;
      }
      submission.current ??= { id: crypto.randomUUID(), fingerprint };
      writeSessionValue(
        attemptKey,
        JSON.stringify({
          ...submission.current,
          expiresAt: Date.now() + 60 * 60_000,
        })
      );
      const result = await createRepeatRequestAction({
        ...input,
        submissionId: submission.current.id,
      });
      if (result.ok) {
        writeSessionValue(attemptKey, null);
        dispatch(requestActions.extraDirtyChanged(false));
        setCreated(result.id);
        return;
      }
      if ('existingId' in result) {
        setRecovery({ existingId: result.existingId, checked: true });
      } else if ('unauthenticated' in result) {
        setNeedsSignIn(true);
      } else if (!('outcomeUnknown' in result)) {
        submission.current = null;
        writeSessionValue(attemptKey, null);
      }
      if ('consentVersionId' in result && result.consentVersionId) {
        setValue('consent', false);
        setConsentVersionId(result.consentVersionId);
      }
      setFailure(result.message);
    } catch {
      setFailure(unknownSubmission);
    } finally {
      busy.current = false;
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    if (needsSignIn || recovery) {
      event.preventDefault();
      return;
    }
    return handleSubmit((values) => send(values, false))(event);
  }

  async function checkPrevious() {
    if (!submission.current || busy.current) return;
    busy.current = true;
    setChecking(true);
    setFailure('');
    try {
      const result = await checkRepeatRequestAction(submission.current.id);
      if (result.ok) {
        setRecovery({ existingId: result.id ?? undefined, checked: true });
        return;
      }
      if ('unauthenticated' in result) setNeedsSignIn(true);
      setFailure(result.message);
    } catch {
      setFailure('Не удалось проверить отправку. Попробуйте ещё раз.');
    } finally {
      busy.current = false;
      setChecking(false);
    }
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
      aria-busy={isSubmitting || checking}
    >
      {failure && (
        <p className="field-error" role="alert">
          {failure}
        </p>
      )}
      <fieldset className="request-fields" disabled={isSubmitting || checking}>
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
          loadStatus={consentStatus}
          onRetry={retry}
        />
        {recovery && (
          <div className={styles.formGroup}>
            <p role="status">
              {recovery.existingId
                ? `Ранее сохранена заявка № ${recovery.existingId}. Текущие данные не отправлены.`
                : recovery.checked
                  ? 'Предыдущая заявка пока не найдена. Если отправить новую, прежняя всё ещё может появиться.'
                  : 'Результат предыдущей отправки неизвестен. Проверьте её, прежде чем отправлять изменённые данные.'}
            </p>
            {recovery.existingId && (
              <Link
                className="text-button"
                href={`${accountSections.requests.href}#request-${recovery.existingId}`}
              >
                Открыть сохранённую заявку
              </Link>
            )}
          </div>
        )}
        {needsSignIn ? (
          <button className="button" type="button" onClick={signInAgain}>
            {draftUnavailable ? 'Войти без черновика' : 'Войти снова'}
          </button>
        ) : recovery ? (
          <div className={styles.formGroup}>
            {!recovery.existingId && (
              <button className="button" type="button" onClick={checkPrevious}>
                {checking ? 'Проверяем…' : 'Проверить предыдущую отправку'}
              </button>
            )}
            <button
              className="text-button"
              type="button"
              disabled={consentVersionId === null}
              onClick={(event) =>
                handleSubmit((values) => send(values, true))(event)
              }
            >
              Отправить новую заявку
            </button>
          </div>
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
