'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import z from 'zod';
import {
  confirmRegistrationAction,
  requestPasswordResetAction,
  resendRegistrationAction,
  resetPasswordAction,
} from '../actions/auth';
import { ResendCodeButton } from '../components/ResendCodeButton';
import { AuthForm } from '../components/AuthForm';
import { AuthPasswordField } from '../components/AuthPasswordField';
import { registerFormSchema } from '../model/register-schema';
import { credentialLimits } from '../../domain/credentials';
import { authPageHref } from '../return-to';

export function EmailCodeForm({
  purpose,
  id: initialId,
  email,
  returnTo,
  onBack,
  onConsentChanged,
}: {
  purpose: 'registration' | 'password_reset';
  id: string;
  email: string;
  returnTo: string;
  onBack: () => void;
  onConsentChanged?: (id: number) => void;
}) {
  const router = useRouter();
  const [id, setId] = useState(initialId);
  const [resending, setResending] = useState(false);
  const [restartRequired, setRestartRequired] = useState(false);
  const [notice, setNotice] = useState(
    purpose === 'registration'
      ? `Отправили код на ${email}. Он действует 10 минут.`
      : `Если аккаунт ${email} существует, письмо с кодом придёт на эту почту. Код действует 10 минут.`
  );
  const schema = z.object({
    code: z.string().regex(/^\d{6}$/, 'Введите шестизначный код из письма.'),
    password:
      purpose === 'password_reset'
        ? registerFormSchema.shape.password
        : z.string(),
  });
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting, submitCount },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { code: '', password: '' },
    mode: 'onTouched',
  });

  const submit = handleSubmit(async ({ code, password }) => {
    try {
      if (purpose === 'registration') {
        const result = await confirmRegistrationAction({ id, code });
        if (result.ok) {
          router.replace(
            result.withoutSession
              ? authPageHref('/login', returnTo, true)
              : returnTo
          );
        } else if (
          result.code === 'consent_changed' &&
          result.currentConsentVersionId !== undefined &&
          onConsentChanged
        ) {
          onConsentChanged(result.currentConsentVersionId);
        } else {
          setError(result.code === 'invalid_code' ? 'code' : 'root', {
            message: result.message,
          });
        }
      } else {
        const result = await resetPasswordAction({ id, code, password });
        if (result.ok) {
          const params = new URLSearchParams({ reset: '1', returnTo });
          router.replace(`/login?${params}`);
        } else {
          setError(result.code === 'invalid_code' ? 'code' : 'root', {
            message: result.message,
          });
        }
      }
    } catch {
      setError('root', {
        message: 'Не удалось проверить код. Попробуйте ещё раз.',
      });
    }
  });

  async function resend() {
    if (resending || isSubmitting || restartRequired) return;
    setResending(true);
    clearErrors('root');
    try {
      const result =
        purpose === 'registration'
          ? await resendRegistrationAction(id)
          : await requestPasswordResetAction({ email });
      if (result.ok) {
        setId(result.id);
        setValue('code', '');
        clearErrors('code');
        setNotice(
          purpose === 'registration'
            ? `Новый код отправлен на ${email}. Он действует 10 минут.`
            : 'Если аккаунт существует, новый код отправлен на почту.'
        );
      } else if (result.code === 'invalid_code') {
        setRestartRequired(true);
        setError('root', {
          message:
            'Срок действия кода истёк. Вернитесь к данным и запросите новый код.',
        });
      } else {
        setError('root', { message: result.message });
      }
    } catch {
      setError('root', {
        message: 'Не удалось отправить код. Попробуйте ещё раз.',
      });
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthForm
      title={purpose === 'registration' ? 'Подтвердите почту' : 'Новый пароль'}
      submitLabel={
        purpose === 'registration'
          ? 'Подтвердить и создать аккаунт'
          : 'Сохранить пароль'
      }
      onSubmit={submit}
      isSubmitting={isSubmitting}
      submitCount={submitCount}
      pendingLabel={
        purpose === 'registration' ? 'Проверяем код…' : 'Сохраняем пароль…'
      }
      busy={isSubmitting || resending}
      disabled={restartRequired}
      secondaryAction={
        !restartRequired && (
          <ResendCodeButton
            key={id}
            sending={resending}
            disabled={isSubmitting}
            onResend={resend}
          />
        )
      }
      notice={notice}
      error={errors.root?.message}
      alternative={
        <button
          className="text-button"
          type="button"
          disabled={isSubmitting || resending}
          onClick={onBack}
        >
          {purpose === 'registration' ? 'Вернуться к данным' : 'Изменить почту'}
        </button>
      }
    >
      <FormField
        id="auth-code"
        label="Код из письма *"
        error={errors.code?.message}
        errorRole="alert"
      >
        <input
          id="auth-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          spellCheck={false}
          maxLength={6}
          required
          {...register('code')}
          aria-invalid={Boolean(errors.code)}
          aria-describedby={errors.code ? 'auth-code-error' : undefined}
        />
      </FormField>
      {purpose === 'password_reset' && (
        <AuthPasswordField
          password={register('password')}
          label="Новый пароль *"
          passwordError={errors.password?.message}
          passwordAutoComplete="new-password"
          passwordHint={`Не менее ${credentialLimits.passwordMin} символов.`}
        />
      )}
    </AuthForm>
  );
}
