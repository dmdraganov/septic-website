'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { requestPasswordResetAction } from '../actions/auth';
import { AuthForm } from '../components/AuthForm';
import { useEmailCodeChallenge } from '../hooks/useEmailCodeChallenge';
import { loginFormSchema } from '../model/login-schema';
import { authPageHref } from '../return-to';
import { EmailCodeForm } from './EmailCodeForm';

export function PasswordRecoveryForm({ returnTo }: { returnTo: string }) {
  const [challenge, setChallenge] = useEmailCodeChallenge('password_reset');
  const {
    register,
    handleSubmit,
    setError,
    setValue,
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
        challenge={challenge}
        purpose="password_reset"
        returnTo={returnTo}
        onBack={() => {
          setValue('email', challenge.email);
          setChallenge(null);
        }}
        onChallenge={setChallenge}
      />
    );
  return (
    <AuthForm
      title="Сброс пароля"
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
