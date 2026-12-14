import { FormField } from '@/shared/presentation/components/forms/FormField';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import styles from '../styles/auth-form.module.css';

export function AuthPasswordField({
  password,
  passwordError,
  passwordAutoComplete,
  passwordHint,
  label = 'Пароль *',
}: {
  password: UseFormRegisterReturn;
  label?: string;
  passwordError?: string;
  passwordAutoComplete: 'current-password' | 'new-password';
  passwordHint?: string;
}) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const passwordDescription = [
    passwordHint && 'auth-password-hint',
    passwordError && 'auth-password-error',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <FormField
      id="auth-password"
      label={label}
      error={passwordError}
      errorRole="alert"
    >
      <div className={styles.password}>
        <input
          id="auth-password"
          className={styles.passwordInput}
          spellCheck={false}
          autoCapitalize="none"
          type={passwordVisible ? 'text' : 'password'}
          autoComplete={passwordAutoComplete}
          required
          {...password}
          aria-invalid={Boolean(passwordError)}
          aria-describedby={passwordDescription || undefined}
        />
        <button
          className={`icon-button ${styles.toggle}`}
          type="button"
          aria-label={passwordVisible ? 'Скрыть пароль' : 'Показать пароль'}
          aria-controls="auth-password"
          onClick={() => setPasswordVisible(!passwordVisible)}
        >
          {passwordVisible ? (
            <EyeOff size={20} aria-hidden="true" />
          ) : (
            <Eye size={20} aria-hidden="true" />
          )}
        </button>
      </div>
      {passwordHint ? (
        <span className="caption" id="auth-password-hint">
          {passwordHint}
        </span>
      ) : null}
    </FormField>
  );
}
