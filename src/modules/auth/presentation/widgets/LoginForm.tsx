'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { loginAction } from '../actions/auth';
import { refreshSiteSession } from '../session-events';
import { AuthCredentialsFields } from '../components/AuthCredentialsFields';
import { AuthForm } from '../components/AuthForm';
import { loginFormSchema } from '../model/login-schema';
import { authPageHref } from '../return-to';

export function LoginForm({
  justRegistered = false,
  passwordReset = false,
  accountUpdated = false,
  returnTo,
}: {
  justRegistered?: boolean;
  passwordReset?: boolean;
  accountUpdated?: boolean;
  returnTo: string;
}) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, submitCount },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });

  const submit = handleSubmit(async (input) => {
    try {
      const result = await loginAction(input);
      if (result.ok) {
        refreshSiteSession();
        router.replace(returnTo);
      } else {
        setError('root', { message: result.message });
      }
    } catch {
      setError('root', { message: 'Не удалось войти. Попробуйте позже.' });
    }
  });

  return (
    <AuthForm
      title="Вход в аккаунт"
      submitLabel="Войти"
      notice={
        accountUpdated
          ? 'Данные аккаунта обновлены. Войдите снова.'
          : passwordReset
            ? 'Пароль изменён. Войдите с новым паролем.'
            : justRegistered
              ? 'Аккаунт создан. Войдите с указанной почтой и паролем.'
              : undefined
      }
      alternative={
        <>
          Впервые здесь?{' '}
          <Link
            className="text-button"
            href={authPageHref('/register', returnTo)}
          >
            Зарегистрироваться
          </Link>
        </>
      }
      onSubmit={submit}
      isSubmitting={isSubmitting}
      submitCount={submitCount}
      pendingLabel="Входим…"
      error={errors.root?.message}
    >
      <AuthCredentialsFields
        email={register('email')}
        emailError={errors.email?.message}
        password={register('password')}
        passwordError={errors.password?.message}
        passwordAutoComplete="current-password"
      />
      <Link
        className="text-button"
        href={authPageHref('/forgot-password', returnTo)}
      >
        Забыли пароль?
      </Link>
    </AuthForm>
  );
}
