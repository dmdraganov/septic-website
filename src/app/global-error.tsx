'use client';

import { SiteErrorNotice } from '@/shared/presentation/components/SiteErrorNotice';
import styles from '@/shared/presentation/components/site-error-notice.module.css';
import '@/shared/presentation/styles/index.css';

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="ru">
      <body>
        <main className={styles.standalone}>
          <SiteErrorNotice retry={retry} />
        </main>
      </body>
    </html>
  );
}
