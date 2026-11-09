'use client';

import { useRef, useState } from 'react';
import type { AccountChangeField } from '../../domain/account';
import { AccountChangeForm } from './AccountChangeForm';
import styles from '../styles/account.module.css';

const labels = {
  email: 'Электронная почта',
  phone: 'Телефон',
  password: 'Пароль',
} as const;
const changeLabels = {
  email: 'Изменить электронную почту',
  phone: 'Изменить телефон',
  password: 'Изменить пароль',
} as const;

export function AccountSecurity({
  email,
  phone,
  onDirtyChange,
}: {
  email: string;
  phone: string | null;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [editing, setEditing] = useState<AccountChangeField | null>(null);
  const [notice, setNotice] = useState('');
  const buttons = useRef<
    Partial<Record<AccountChangeField, HTMLButtonElement | null>>
  >({});
  function close(field: AccountChangeField, saved = false) {
    setEditing(null);
    if (saved)
      setNotice(
        `${labels[field]} ${field === 'email' ? 'изменена' : 'изменён'}. Другие сеансы завершены.`
      );
    onDirtyChange(false);
    setTimeout(() => buttons.current[field]?.focus());
  }
  return (
    <div className={styles.security}>
      {notice && (
        <p className={styles.success} role="status">
          {notice}
        </p>
      )}
      {(['email', 'phone', 'password'] as const).map((field) => (
        <div className={styles.securityItem} key={field}>
          <div className={styles.securityRow}>
            <div className={styles.securityValue}>
              <h3 id={`account-${field}-title`}>{labels[field]}</h3>
              <p>
                {field === 'email'
                  ? email
                  : field === 'phone'
                    ? (phone ?? 'Не указан')
                    : '••••••••'}
              </p>
            </div>
            <button
              type="button"
              className="text-button"
              aria-label={
                field === 'phone' && !phone
                  ? 'Добавить телефон'
                  : changeLabels[field]
              }
              aria-expanded={editing === field}
              aria-controls={`account-${field}-editor`}
              disabled={editing !== null}
              ref={(element) => {
                buttons.current[field] = element;
              }}
              onClick={() => {
                setNotice('');
                setEditing(field);
              }}
            >
              {field === 'phone' && !phone ? 'Добавить' : 'Изменить'}
            </button>
          </div>
          <div id={`account-${field}-editor`} hidden={editing !== field}>
            {editing === field && (
              <AccountChangeForm
                field={field}
                onCancel={() => close(field)}
                onSaved={() => close(field, true)}
                onDirtyChange={onDirtyChange}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
