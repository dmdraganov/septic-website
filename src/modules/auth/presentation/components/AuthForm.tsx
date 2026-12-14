import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type FormEventHandler,
  type ReactNode,
} from 'react';
import { AuthSubmitButton } from './AuthSubmitButton';
import { useAuthFormInteractions } from '../hooks/useAuthFormInteractions';
import styles from '../styles/auth-form.module.css';

const subscribeToHydration = () => () => {};

export function AuthForm({
  title,
  submitLabel,
  pendingLabel,
  alternative,
  secondaryAction,
  onSubmit,
  isSubmitting,
  submitCount,
  busy = isSubmitting,
  disabled = false,
  error,
  notice,
  description,
  children,
}: {
  title: string;
  submitLabel: string | null;
  pendingLabel: string;
  alternative: ReactNode;
  secondaryAction?: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
  isSubmitting: boolean;
  submitCount: number;
  busy?: boolean;
  disabled?: boolean;
  error?: string;
  notice?: string;
  description?: string;
  children: ReactNode;
}) {
  const ready = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false
  );
  const form = useAuthFormInteractions(submitCount, busy);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, [title]);

  return (
    <>
      <div className={styles.heading}>
        <h1 id="auth-title" ref={heading} tabIndex={-1}>
          {title}
        </h1>
        {description && <p className="muted">{description}</p>}
        {notice && (
          <p className={styles.result} role="status">
            {notice}
          </p>
        )}
      </div>

      <form
        {...form}
        method="post"
        noValidate
        onSubmit={(event) => {
          if (!ready || busy || disabled) event.preventDefault();
          else onSubmit(event);
        }}
        aria-busy={busy}
      >
        <fieldset className={styles.fields} disabled={!ready || busy}>
          {children}
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          {submitLabel && (
            <AuthSubmitButton
              pending={isSubmitting}
              pendingLabel={pendingLabel}
              disabled={disabled}
            >
              {submitLabel}
            </AuthSubmitButton>
          )}
          {secondaryAction}
        </fieldset>
      </form>

      <div className={styles.alternative}>{alternative}</div>
    </>
  );
}
