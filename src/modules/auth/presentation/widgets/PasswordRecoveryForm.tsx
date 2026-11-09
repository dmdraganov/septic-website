'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { requestPasswordResetAction } from '../actions/auth';
import { AuthForm } from '../components/AuthForm';
import { loginFormSchema } from '../model/login-schema';
import { authPageHref } from '../return-to';
import { EmailCodeForm } from './EmailCodeForm';

export function PasswordRecoveryForm({ returnTo }: { returnTo: string }) {
  const [challenge, setChallenge] = useState<{
    id: string;
    email: string;
  } | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, submitCount },
  } = useForm({
    resolver: zodResolver(loginFormSchema.pick({ email: true })),
    defaultValues: { email: '' },
    mode: 'onTouched',
  });
  const submit = handleSubmit(async (input) => {
    try {
      const result = await requestPasswordResetAction(input);
      if (result.ok) setChallenge({ id: result.id, email: result.email });
      else setError('root', { message: result.message });
    } catch {
      setError('root', {
        message: 'Не удалось запросить код. Попробуйте позже.',
      });
    }
  });
  if (challenge)
    return (
      <EmailCodeForm
        {...challenge}
        purpose="password_reset"
        returnTo={returnTo}
        onBack={() => setChallenge(null)}
      />
    );
  return (
    <AuthForm
      title="Восстановление пароля"
      submitLabel="Получить код"
      description="Укажите почту аккаунта, чтобы получить код для смены пароля."
      onSubmit={submit}
      isSubmitting={isSubmitting}
      submitCount={submitCount}
      pendingLabel="Отправляем код…"
      error={errors.root?.message}
      alternative={
        <Link className="text-button" href={authPageHref('/login', returnTo)}>
          Вернуться ко входу
        </Link>
      }
    >
      <FormField
        id="auth-email"
        label="Электронная почта *"
        error={errors.email?.message}
        errorRole="alert"
      >
        <input
          id="auth-email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          autoCapitalize="none"
          required
          {...register('email')}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? 'auth-email-error' : undefined}
        />
      </FormField>
    </AuthForm>
  );
}
