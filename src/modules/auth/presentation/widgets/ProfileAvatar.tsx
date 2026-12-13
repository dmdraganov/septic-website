'use client';

import {
  avatarMaxBytes,
  imageMimeTypes,
  profileAvatarPath,
} from '@/shared/domain/media/image';
import { Camera, UserRound } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useRef, useState, type ChangeEvent } from 'react';
import styles from '../styles/account.module.css';

const uploadFailure = 'Не удалось сохранить фото. Попробуйте ещё раз.';

export function ProfileAvatar({ avatarPath }: { avatarPath: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [saved, setSaved] = useState<{
    previous: string | null;
    path: string;
  }>();
  const [status, setStatus] = useState<'idle' | 'uploading' | 'saved'>('idle');
  const [error, setError] = useState('');
  const current = saved?.previous === avatarPath ? saved.path : avatarPath;
  const uploading = status === 'uploading';

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || uploading) return;

    setError('');
    setStatus('idle');
    if (file.size > avatarMaxBytes) {
      setError('Выберите фото размером до 2 МБ.');
      return;
    }

    const body = new FormData();
    body.set('file', file);
    setStatus('uploading');
    try {
      const response = await fetch('/api/account/avatar', {
        method: 'PUT',
        body,
      });
      const result = await response.json().catch(() => null);
      const path = profileAvatarPath(
        typeof result?.avatarPath === 'string' ? result.avatarPath : null
      );
      if (!response.ok || !path) {
        setError(
          typeof result?.error === 'string' ? result.error : uploadFailure
        );
        setStatus('idle');
        return;
      }

      setSaved({ previous: avatarPath, path });
      setStatus('saved');
      router.refresh();
    } catch {
      setError(uploadFailure);
      setStatus('idle');
    }
  }

  return (
    <section
      className={`${styles.profile} ${styles.avatarPanel}`}
      aria-labelledby="avatar-title"
    >
      <div className={styles.avatar}>
        {current ? (
          <Image
            src={current}
            alt="Фото профиля"
            width={88}
            height={88}
            unoptimized
          />
        ) : (
          <UserRound aria-hidden="true" />
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={imageMimeTypes.join(',')}
        onChange={upload}
        disabled={uploading}
        hidden
      />
      <h2 className={styles.avatarHeading} id="avatar-title">
        Фото профиля
      </h2>
      <button
        className="button secondary"
        type="button"
        disabled={uploading}
        onClick={() => input.current?.click()}
      >
        <Camera size={20} aria-hidden="true" />
        {uploading
          ? 'Загружаем фото…'
          : current
            ? 'Заменить фото'
            : 'Загрузить фото'}
      </button>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
      {status === 'saved' && <p role="status">Фото сохранено.</p>}
    </section>
  );
}
