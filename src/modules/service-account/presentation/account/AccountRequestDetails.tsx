'use client';

import { ChevronDown } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import type { MouseEvent, ReactNode } from 'react';
import styles from './service-dashboard.module.css';

export function AccountRequestDetails({
  requestId,
  children,
}: {
  requestId: number;
  children: ReactNode;
}) {
  const search = useSearchParams();
  const id = String(requestId);
  const open = search.getAll('request').includes(id);

  function toggle(event: MouseEvent<HTMLElement>) {
    event.preventDefault();
    const url = new URL(window.location.href);
    if (url.searchParams.getAll('request').includes(id)) {
      url.searchParams.delete('request', id);
      if (url.hash === `#request-${id}`) url.hash = '';
    } else {
      url.searchParams.append('request', id);
    }
    window.history.replaceState(null, '', url);
  }

  return (
    <details className={styles.details} open={open}>
      <summary
        aria-label={`Подробнее о заявке № ${requestId}`}
        onClick={toggle}
      >
        <ChevronDown size={20} aria-hidden="true" />
        Подробнее
      </summary>
      {children}
    </details>
  );
}
