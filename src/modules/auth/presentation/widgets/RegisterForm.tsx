'use client';

import { ConsentField } from '@/modules/legal-documents/presentation/components/ConsentField';
import { useConsentVersion } from '@/modules/legal-documents/presentation/hooks/useConsentVersion';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import { PhoneInput } from '@/shared/presentation/components/forms/PhoneInput';
import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { credentialLimits } from '../../domain/credentials';
import { registerAction } from '../actions/auth';
import { AuthCredentialsFields } from '../components/AuthCredentialsFields';
import { AuthForm } from '../components/AuthForm';
import { useEmailCodeChallenge } from '../hooks/useEmailCodeChallenge';
import { EmailCodeForm } from './EmailCodeForm';
import { registerFormSchema } from '../model/register-schema';
import { authPageHref } from '../return-to';

export function RegisterForm({ returnTo }: { returnTo: string }) {
  const [challenge, setChallenge] = useEmailCodeChallenge('registration');
  const { consentVersionId, setConsentVersionId, failed, retry } =
    useConsentVersion();
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting, submitCount },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      name: '',
      email: '',
      phone: '',
      password: '',
      consent: false,
    },
    mode: 'onTouched',
  });

  const submit = handleSubmit(async (input) => {
    if (consentVersionId === null) return;

    try {
      const result = await registerAction({ ...input, consentVersionId });
      if (result.ok) {
        setChallenge({ id: result.id, email: result.email });
      } else if (result.code === 'invalid_name') {
        setError('name', { message: result.fieldErrors.name });
      } else if (result.code === 'email_taken') {
        setError('email', { message: result.message });
      } else if (
        result.code === 'consent_changed' &&
        result.currentConsentVersionId !== undefined
      ) {
        setConsentVersionId(result.currentConsentVersionId);
        setValue('consent', false);
        setError('consent', { message: result.message });
      } else {
        setError('root', { message: result.message });
      }
    } catch {
      setError('root', {
        message: 'Не удалось создать аккаунт. Попробуйте позже.',
      });
    }
  });

  if (challenge) {
    return (
      <EmailCodeForm
        purpose="registration"
        challenge={challenge}
        returnTo={returnTo}
        onBack={() => {
          setValue('email', challenge.email);
          setChallenge(null);
        }}
        onChallenge={setChallenge}
        onConsentChanged={(id) => {
          setValue('email', challenge.email);
          setChallenge(null);
          setConsentVersionId(id);
          setValue('consent', false);
          setError('consent', {
            message:
              'Согласие обновилось. Подтвердите новую версию и отправьте форму ещё раз.',
          });
        }}
      />
    );
  }

  return (
    <AuthForm
      title="Регистрация"
      submitLabel="Получить код"
      description="Заполните данные и подтвердите почту, чтобы создать аккаунт."
      alternative={
        <>
          Уже есть аккаунт?{' '}
          <Link className="text-button" href={authPageHref('/login', returnTo)}>
            Войти
          </Link>
        </>
      }
      onSubmit={submit}
      isSubmitting={isSubmitting}
      submitCount={submitCount}
      pendingLabel="Отправляем код…"
      disabled={consentVersionId === null}
      error={errors.root?.message}
    >
      <FormField
        id="auth-name"
        label="Имя *"
        error={errors.name?.message}
        errorRole="alert"
      >
        <input
          id="auth-name"
          autoComplete="given-name"
          placeholder="Например, Анна"
          required
          {...register('name')}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? 'auth-name-error' : undefined}
        />
      </FormField>
      <FormField
        id="auth-phone"
        label="Телефон для связи *"
        error={errors.phone?.message}
        errorRole="alert"
      >
        <PhoneInput
          id="auth-phone"
          required
          {...register('phone')}
          aria-invalid={Boolean(errors.phone)}
          aria-describedby={errors.phone ? 'auth-phone-error' : undefined}
        />
      </FormField>
      <AuthCredentialsFields
        email={register('email')}
        emailError={errors.email?.message}
        password={register('password')}
        passwordError={errors.password?.message}
        passwordAutoComplete="new-password"
        passwordHint={`Не менее ${credentialLimits.passwordMin} символов.`}
      />
      <ConsentField
        purpose="для создания и ведения кабинета"
        {...register('consent')}
        disabled={consentVersionId === null}
        error={errors.consent?.message}
      />
      {consentVersionId === null && !failed && (
        <p className="caption" role="status">
          Загружаем согласие…
        </p>
      )}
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
    </AuthForm>
  );
}
