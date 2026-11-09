'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Camera, UserRound } from 'lucide-react';
import { LogoutForm } from '../components/LogoutForm';
import { ProfileForm } from './ProfileForm';
import { AccountSecurity } from './AccountSecurity';
import styles from '../styles/account.module.css';
import { useUnsavedChangesGuard } from '@/shared/presentation/hooks/useUnsavedChangesGuard';
import { Modal } from '@/shared/presentation/components/Modal';

export function AccountOverview({
  name,
  surname,
  patronymic,
  email,
  phone,
}: {
  name: string;
  surname: string | null;
  patronymic: string | null;
  email: string;
  phone: string | null;
}) {
  const [profileDirty, setProfileDirty] = useState(false);
  const [securityDirty, setSecurityDirty] = useState(false);
  const navigation = useUnsavedChangesGuard(
    profileDirty || securityDirty,
    () => {
      setProfileDirty(false);
      setSecurityDirty(false);
    }
  );
  return (
    <div className={`container ${styles.overview}`}>
      <div className={styles.content}>
        <section className={styles.profile} aria-labelledby="profile-title">
          <ProfileForm
            name={name}
            surname={surname}
            patronymic={patronymic}
            onDirtyChange={setProfileDirty}
          />
        </section>
        <section className={styles.profile} aria-labelledby="security-title">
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
      </div>
      <aside className={styles.sidebar} aria-label="Фото профиля и помощь">
        <section className={styles.avatarPanel} aria-labelledby="avatar-title">
          <div className={styles.avatar}>
            <UserRound size={40} aria-hidden="true" />
          </div>
          <h2 id="avatar-title">Фото профиля</h2>
          <button
            className="button secondary"
            type="button"
            disabled
            aria-describedby="avatar-note"
          >
            <Camera size={20} aria-hidden="true" />
            Загрузить фото
          </button>
          <p className="caption" id="avatar-note">
            Загрузка фото пока недоступна.
          </p>
        </section>
        <section className={styles.support} aria-labelledby="support-title">
          <h2 id="support-title">Помощь с септиком</h2>
          <p>Ответим на вопросы о подборе, монтаже и обслуживании.</p>
          <Link className="text-button" href="/contacts">
            Связаться с нами
          </Link>
        </section>
        <div className={styles.logout}>
          <LogoutForm />
        </div>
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
