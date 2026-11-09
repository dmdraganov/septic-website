import { FormField } from '@/shared/presentation/components/forms/FormField';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { AuthPasswordField } from './AuthPasswordField';

export function AuthCredentialsFields({
  email,
  emailError,
  password,
  passwordError,
  passwordAutoComplete,
  passwordHint,
}: {
  email: UseFormRegisterReturn<'email'>;
  emailError?: string;
  password: UseFormRegisterReturn<'password'>;
  passwordError?: string;
  passwordAutoComplete: 'current-password' | 'new-password';
  passwordHint?: string;
}) {
  return (
    <>
      <FormField
        id="auth-email"
        label="Электронная почта *"
        error={emailError}
        errorRole="alert"
      >
        <input
          id="auth-email"
          type="email"
          autoComplete="username"
          spellCheck={false}
          autoCapitalize="none"
          placeholder="name@example.ru"
          required
          {...email}
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? 'auth-email-error' : undefined}
        />
      </FormField>
      <AuthPasswordField
        {...{
          password,
          passwordError,
          passwordAutoComplete,
          passwordHint,
        }}
      />
    </>
  );
}
