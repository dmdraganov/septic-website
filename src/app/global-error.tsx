'use client';

import { SiteErrorNotice } from '@/shared/presentation/components/SiteErrorNotice';

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="ru">
      <body>
        <main
          style={{
            margin: '3rem auto',
            padding: '0 1rem',
            maxWidth: '40rem',
            fontFamily: 'system-ui',
          }}
        >
          <SiteErrorNotice retry={retry} />
        </main>
      </body>
    </html>
  );
}
