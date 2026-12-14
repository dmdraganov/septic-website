'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useEffect, useRef, useState } from 'react';
import { AuthSubmitButton } from '../components/AuthSubmitButton';
import { ProfileSignInLink } from '../components/ProfileSignInLink';
import { useAuthFormInteractions } from '../hooks/useAuthFormInteractions';
import { profileSchema } from '../../domain/account';
import { updateProfileAction } from '../actions/account';
import { refreshSiteSession } from '../session-events';
import { FormField } from '@/shared/presentation/components/forms/FormField';
import styles from '../styles/account.module.css';

const profileFields = [
  ['name', 'Имя', 'given-name', 25],
  ['surname', 'Фамилия', 'family-name', 50],
  ['patronymic', 'Отчество', 'additional-name', 50],
] as const;

export function ProfileForm({
  name,
  surname,
  patronymic,
  onDirtyChange,
}: {
  name: string;
  surname: string | null;
  patronymic: string | null;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const openedEditor = useRef(false);
  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, submitCount, defaultValues },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name,
      surname: surname ?? '',
      patronymic: patronymic ?? '',
    },
    mode: 'onTouched',
  });
  const fields = useWatch({ control });
  const hasChanges = profileFields.some(
    ([field]) => fields[field]?.trim() !== defaultValues?.[field]?.trim()
  );
  const { ref: form, onBlurCapture } = useAuthFormInteractions(
    submitCount,
    isSubmitting
  );

  useEffect(() => {
    onDirtyChange(hasChanges);
  }, [hasChanges, onDirtyChange]);

  useEffect(() => {
    if (editing) {
      openedEditor.current = true;
      form.current?.querySelector<HTMLInputElement>('#profile-name')?.focus();
    } else if (openedEditor.current) {
      editButton.current?.focus();
    }
  }, [editing, form]);

  const submit = handleSubmit(async (input) => {
    setSaved(false);
    try {
      const result = await updateProfileAction(input);
      if (result.ok) {
        refreshSiteSession();
        reset(input);
        setSaved(true);
        setEditing(false);
      } else if (result.code === 'invalid_profile') {
        for (const [field] of profileFields) {
          const message = result.fieldErrors[field];
          if (message) setError(field, { message });
        }
      } else {
        setError('root', { message: result.message, type: result.code });
      }
    } catch {
      setError('root', {
        message: 'Не удалось сохранить данные. Попробуйте ещё раз.',
      });
    }
  });

  const heading = <h2 id="profile-title">Личные данные</h2>;

  if (!editing) {
    return (
      <>
        <div className={styles.profileHeading}>
          {heading}
          <button
            ref={editButton}
            type="button"
            className="text-button"
            aria-label="Изменить ФИО"
            onClick={() => {
              setSaved(false);
              setEditing(true);
            }}
          >
            Изменить
          </button>
        </div>
        <dl className={styles.profileDetails}>
          {profileFields.map(([field, label]) => {
            const value = defaultValues?.[field]?.trim();
            return (
              <div key={field}>
                <dt>{label}</dt>
                <dd className={value ? undefined : 'muted'}>
                  {value || 'Не указано'}
                </dd>
              </div>
            );
          })}
        </dl>
        {saved && (
          <p className={styles.success} role="status">
            Данные сохранены.
          </p>
        )}
      </>
    );
  }

  return (
    <>
      {heading}
      <form
        ref={form}
        className={styles.nameEditor}
        onBlurCapture={onBlurCapture}
        method="post"
        noValidate
        onSubmit={(event) => {
          if (!hasChanges || isSubmitting) event.preventDefault();
          else void submit(event);
        }}
        aria-busy={isSubmitting}
      >
        <fieldset disabled={isSubmitting} className={styles.fields}>
          <div className={styles.nameGrid}>
            {profileFields.map(([field, label, autoComplete, maxLength]) => (
              <FormField
                key={field}
                id={`profile-${field}`}
                label={field === 'name' ? `${label} *` : label}
                error={errors[field]?.message}
                errorRole="alert"
              >
                <input
                  id={`profile-${field}`}
                  defaultValue={defaultValues?.[field]}
                  autoComplete={autoComplete}
                  maxLength={maxLength}
                  required={field === 'name'}
                  {...register(field)}
                  aria-invalid={Boolean(errors[field])}
                  aria-describedby={
                    errors[field] ? `profile-${field}-error` : undefined
                  }
                />
              </FormField>
            ))}
          </div>
          {hasChanges && errors.root && (
            <div>
              <p className="field-error" role="alert">
                {errors.root.message}
              </p>
              {errors.root.type === 'unauthenticated' && <ProfileSignInLink />}
            </div>
          )}
          <div className={styles.formActions}>
            {hasChanges && (
              <AuthSubmitButton
                pending={isSubmitting}
                pendingLabel="Сохраняем…"
              >
                Сохранить данные
              </AuthSubmitButton>
            )}
            <button
              type="button"
              className="text-button"
              onClick={() => {
                reset();
                setEditing(false);
              }}
            >
              Отмена
            </button>
          </div>
        </fieldset>
      </form>
    </>
  );
}
