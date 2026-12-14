'use client';

import { RotateCw } from 'lucide-react';
import Image from 'next/image';
import { useId, useTransition } from 'react';
import { phone } from '@/shared/presentation/data/contacts';
import { images } from '@/shared/presentation/data/images';
import styles from './site-error-notice.module.css';

export function SiteErrorNotice({ retry }: { retry: () => void }) {
  const headingId = useId();
  const [pending, startTransition] = useTransition();
  const loadingLabel = 'Загружаем страницу…';

  return (
    <section
      aria-labelledby={headingId}
      className={`${styles.notice} container`}
      data-site-error
    >
      <div className={styles.content}>
        <div role="alert">
          <h1 id={headingId}>Не удалось загрузить страницу</h1>
        </div>
        <button
          aria-busy={pending}
          className={`${styles.retry} button`}
          disabled={pending}
          type="button"
          onClick={() => startTransition(retry)}
        >
          <RotateCw
            aria-hidden="true"
            className={pending ? 'loading-spinner' : undefined}
          />
          <span className={styles.retryLabel}>
            <span aria-hidden={pending}>Повторить загрузку</span>
            <span aria-hidden={!pending}>{loadingLabel}</span>
          </span>
        </button>
        <span className="sr-only" role="status">
          {pending ? loadingLabel : ''}
        </span>
        <div className={styles.help}>
          <p>Если ошибка повторится, позвоните нам.</p>
          <a className="text-button" href={phone.href}>
            {phone.label}
          </a>
        </div>
      </div>
      <Image
        alt=""
        className={styles.photo}
        sizes="(min-width: 1264px) 686px, 55vw"
        src={images.installation}
        width={1920}
        height={1081}
      />
    </section>
  );
}
