'use client';

import Link from 'next/link';
import { useState } from 'react';
import { LifeBuoy } from 'lucide-react';
import { LogoutForm } from '../components/LogoutForm';
import { ProfileForm } from './ProfileForm';
import { AccountSecurity } from './AccountSecurity';
import { ProfileAvatar } from './ProfileAvatar';
import styles from '../styles/account.module.css';
import { useUnsavedChangesGuard } from '@/shared/presentation/hooks/useUnsavedChangesGuard';
import { Modal } from '@/shared/presentation/components/Modal';

export function AccountOverview({
  name,
  surname,
  patronymic,
  email,
  phone,
  avatarPath,
}: {
  name: string;
  surname: string | null;
  patronymic: string | null;
  email: string;
  phone: string;
  avatarPath: string | null;
}) {
  const [profileDirty, setProfileDirty] = useState(false);
  const [securityDirty, setSecurityDirty] = useState(false);
  const navigation = useUnsavedChangesGuard(
    profileDirty || securityDirty,
    () => {
      setProfileDirty(false);
      setSecurityDirty(false);
    },
    true
  );
  return (
    <div className={styles.overview}>
      <div className={`${styles.profile} ${styles.identity}`}>
        <ProfileAvatar avatarPath={avatarPath} />
        <section
          className={`${styles.profile} ${styles.personal}`}
          aria-labelledby="profile-title"
        >
          <ProfileForm
            name={name}
            surname={surname}
            patronymic={patronymic}
            onDirtyChange={setProfileDirty}
          />
        </section>
      </div>
      <section
        className={`${styles.profile} ${styles.securityPanel}`}
        aria-labelledby="security-title"
      >
        <h2 id="security-title">Контакты и безопасность</h2>
        <p className={styles.description}>
          Изменения подтверждаются кодом из письма на текущую почту.
        </p>
        <AccountSecurity
          email={email}
          phone={phone}
          onDirtyChange={setSecurityDirty}
        />
      </section>
      <aside className={styles.support} aria-label="Помощь и выход">
        <Link className="text-button" href="/contacts">
          <LifeBuoy size={20} aria-hidden="true" />
          Связаться с нами
        </Link>
        <LogoutForm />
      </aside>
      <Modal
        open={navigation.isConfirming}
        onClose={navigation.cancelNavigation}
        title="Уйти без сохранения?"
        className="compact-modal"
      >
        <h2 tabIndex={-1} data-initial-focus>
          Уйти без сохранения?
        </h2>
        <p className="muted">В профиле остались несохранённые изменения.</p>
        <div className="button-row">
          <button
            className="button"
            type="button"
            onClick={navigation.cancelNavigation}
          >
            Остаться
          </button>
          <button
            className="button secondary"
            type="button"
            onClick={navigation.confirmNavigation}
          >
            Уйти без сохранения
          </button>
        </div>
      </Modal>
    </div>
  );
}
