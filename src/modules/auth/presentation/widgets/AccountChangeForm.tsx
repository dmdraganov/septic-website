'use client';

import { refreshSiteSession } from '../session-events';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Mail } from 'lucide-react';
import z from 'zod';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { PhoneInput } from '@/shared/presentation/components/forms/PhoneInput';
import { phoneInputSchema } from '@/shared/presentation/lib/phone-input';
import type { AccountChangeField } from '../../domain/account';
import {
  requestAccountChangeAction,
  resendAccountChangeAction,
  confirmAccountChangeAction,
} from '../actions/account';
import { registerFormSchema } from '../model/register-schema';
import { AuthSubmitButton } from '../components/AuthSubmitButton';
import { ProfileSignInLink } from '../components/ProfileSignInLink';
import { ResendCodeButton } from '../components/ResendCodeButton';
import { useAuthFormInteractions } from '../hooks/useAuthFormInteractions';
import { AuthPasswordField } from '../components/AuthPasswordField';
import styles from '../styles/account.module.css';

const labels = {
  email: 'Новая почта *',
  phone: 'Новый телефон *',
  password: 'Новый пароль *',
} as const;
type Challenge = {
  id: string;
  email: string;
  stage: 'current_email' | 'new_email';
};

export function AccountChangeForm({
  field,
  onCancel,
  onSaved,
  onDirtyChange,
}: {
  field: AccountChangeField;
  onCancel: () => void;
  onSaved: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [target, setTarget] = useState('');
  const [restartRequired, setRestartRequired] = useState(false);
  const [requiresResend, setRequiresResend] = useState(false);
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const ChangeInput = field === 'phone' ? PhoneInput : 'input';
  const valueSchema =
    field === 'email'
      ? registerFormSchema.shape.email
      : field === 'phone'
        ? phoneInputSchema
        : registerFormSchema.shape.password;
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    setValue,
    setFocus,
    formState: { errors, isSubmitting, isDirty, submitCount },
  } = useForm({
    resolver: zodResolver(
      z.object({
        value: challenge ? z.string() : valueSchema,
        code: challenge
          ? z.string().regex(/^\d{6}$/, 'Введите шестизначный код из письма.')
          : z.string(),
      })
    ),
    defaultValues: {
      value: '',
      code: '',
    },
    mode: 'onTouched',
  });
  const busy = isSubmitting || resending;
  const form = useAuthFormInteractions(submitCount, busy);
  useEffect(() => {
    onDirtyChange(isDirty || challenge !== null);
  }, [isDirty, challenge, onDirtyChange]);
  useEffect(() => {
    if (!busy) setFocus(challenge ? 'code' : 'value');
  }, [challenge, busy, setFocus]);
  const submit = handleSubmit(async ({ value, code }) => {
    clearErrors('root');
    try {
      if (!challenge) {
        const result = await requestAccountChangeAction({ field, value });
        if (!result.ok) {
          setError(
            result.code === 'email_taken' || result.code === 'unchanged'
              ? 'value'
              : 'root',
            { message: result.message, type: result.code }
          );
          return;
        }
        setTarget(field === 'password' ? '' : value);
        reset({ value: '', code: '' });
        setChallenge({
          id: result.id,
          email: result.email,
          stage: 'current_email',
        });
      } else {
        const result = await confirmAccountChangeAction({
          id: challenge.id,
          code,
        });
        if (!result.ok) {
          if (result.code === 'invalid_code' || result.code === 'code_expired')
            setRestartRequired(true);
          if (result.code === 'code_attempts_exhausted')
            setRequiresResend(true);
          setError(result.code === 'code_incorrect' ? 'code' : 'root', {
            message: result.message,
            type: result.code,
          });
          return;
        }
        if (result.status === 'new_email') {
          reset({ value: '', code: '' });
          setChallenge({
            id: result.id,
            email: result.email,
            stage: 'new_email',
          });
          setResent(false);
        } else if (result.status === 'reauthenticate') {
          refreshSiteSession();
          router.replace('/login?updated=1&returnTo=%2Faccount');
        } else {
          refreshSiteSession();
          onSaved();
          router.refresh();
        }
      }
    } catch {
      setError('root', {
        message: 'Не удалось выполнить действие. Попробуйте ещё раз.',
      });
    }
  });

  async function resend() {
    if (!challenge || busy || restartRequired) return;
    setResending(true);
    clearErrors('root');
    try {
      const result = await resendAccountChangeAction(challenge.id);
      if (result.ok) {
        setChallenge({ ...challenge, id: result.id, email: result.email });
        setValue('code', '');
        clearErrors('code');
        setResent(true);
        setRequiresResend(false);
      } else if (result.code === 'invalid_code') {
        setRestartRequired(true);
        setError('root', {
          message: 'Код больше недействителен. Начните подтверждение заново.',
        });
      } else setError('root', { message: result.message, type: result.code });
    } catch {
      setError('root', {
        message: 'Не удалось отправить код. Попробуйте ещё раз.',
      });
    } finally {
      setResending(false);
    }
  }

  function restart() {
    setChallenge(null);
    setRestartRequired(false);
    setRequiresResend(false);
    setResent(false);
    reset({ value: target, code: '' }, { keepDefaultValues: true });
  }

  const needsSignIn = errors.root?.type === 'unauthenticated';
  return (
    <form
      {...form}
      className={styles.changeForm}
      method="post"
      noValidate
      onSubmit={(event) => {
        if (busy || restartRequired || requiresResend || needsSignIn)
          event.preventDefault();
        else void submit(event);
      }}
      aria-labelledby={`account-${field}-title`}
      aria-busy={busy}
    >
      <fieldset className={styles.fields} disabled={busy}>
        {challenge ? (
          <>
            <div className={styles.codeNotice} role="status">
              <Mail size={20} aria-hidden="true" />
              <div>
                <p>
                  {challenge.stage === 'new_email'
                    ? 'Подтвердите новую почту'
                    : 'Подтвердите изменение'}
                </p>
                <p>
                  Отправили {resent ? 'новый ' : ''}код на{' '}
                  <strong>{challenge.email}</strong>. Он действует 10 минут.
                </p>
                {field === 'email' && challenge.stage === 'current_email' && (
                  <p>Затем отправим код на новую почту {target}.</p>
                )}
                {field === 'phone' && <p>Новый телефон {target}.</p>}
              </div>
            </div>
            <FormField
              id="account-code"
              label="Код из письма *"
              error={errors.code?.message}
              errorRole="alert"
            >
              <input
                id="account-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                spellCheck={false}
                maxLength={6}
                disabled={restartRequired || requiresResend || needsSignIn}
                required
                {...register('code')}
                aria-invalid={Boolean(errors.code)}
                aria-describedby={
                  errors.code ? 'account-code-error' : undefined
                }
              />
            </FormField>
          </>
        ) : field === 'password' ? (
          <AuthPasswordField
            password={register('value')}
            label="Новый пароль *"
            passwordError={errors.value?.message}
            passwordAutoComplete="new-password"
            passwordHint="От 8 до 128 символов."
          />
        ) : (
          <FormField
            id={`account-new-${field}`}
            label={labels[field]}
            error={errors.value?.message}
            errorRole="alert"
          >
            <ChangeInput
              id={`account-new-${field}`}
              spellCheck={false}
              autoCapitalize="none"
              required
              {...register('value')}
              {...(field === 'email'
                ? { type: 'email', autoComplete: 'email', maxLength: 100 }
                : {})}
              aria-invalid={Boolean(errors.value)}
              aria-describedby={
                errors.value ? `account-new-${field}-error` : undefined
              }
            />
          </FormField>
        )}
        {!challenge && (
          <p className="caption">
            {field === 'email'
              ? 'Сначала подтвердите текущую почту, затем новую. Адрес изменится после двух подтверждений.'
              : 'Отправим код на текущую почту. Изменение сохранится после подтверждения.'}
          </p>
        )}
        {errors.root && (
          <p className="field-error" role="alert">
            {errors.root.message}
          </p>
        )}
        <div className={styles.formActions}>
          {needsSignIn ? (
            <ProfileSignInLink />
          ) : restartRequired ? (
            <button className="button" type="button" onClick={restart}>
              Начать подтверждение заново
            </button>
          ) : !requiresResend ? (
            <AuthSubmitButton
              pending={isSubmitting}
              pendingLabel={challenge ? 'Проверяем код…' : 'Отправляем код…'}
            >
              {!challenge
                ? 'Получить код'
                : field === 'email' && challenge.stage === 'current_email'
                  ? 'Подтвердить текущую почту'
                  : 'Сохранить изменение'}
            </AuthSubmitButton>
          ) : null}
          <button
            type="button"
            className="text-button"
            onClick={onCancel}
            disabled={busy}
          >
            Отмена
          </button>
        </div>
        {challenge && !restartRequired && !needsSignIn && (
          <ResendCodeButton
            key={challenge.id}
            sending={resending}
            disabled={isSubmitting}
            label={requiresResend ? 'Запросить новый код' : undefined}
            onResend={resend}
          />
        )}
      </fieldset>
    </form>
  );
}
