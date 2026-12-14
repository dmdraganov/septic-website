'use client';

import { Brand } from '@/shared/presentation/components/Brand';
import { Footer } from './Footer';
import { Header } from './Header';
import Link from 'next/link';
import { useOpenRequest } from '@/modules/requests/presentation/ui/hooks/useRequest';
import { type ReactNode } from 'react';
import headerStyles from './header.module.css';
import styles from './site-layout.module.css';

export function SiteLayout({
  children,
  signedIn,
  showOfficeLink,
  sessionStatus,
  retrySession,
  pathname,
  invitation,
  catalogHref,
}: {
  children: ReactNode;
  signedIn: boolean;
  showOfficeLink: boolean;
  sessionStatus: 'loading' | 'unavailable' | 'ready';
  retrySession: () => void;
  pathname: string;
  invitation: boolean;
  catalogHref: string;
}) {
  const openRequest = useOpenRequest();
  return (
    <div className={styles.layout}>
      <a className="skip-link" href="#main-content">
        Перейти к содержимому
      </a>
      {invitation ? (
        <header className={headerStyles.siteHeader}>
          <div className={`${headerStyles.headerInner} container`}>
            <Brand />
            <Link
              className={headerStyles.invitationContact}
              href="/contacts"
              referrerPolicy="no-referrer"
            >
              Контакты
            </Link>
          </div>
        </header>
      ) : (
        <Header
          key={`${pathname}:${signedIn}:${sessionStatus}`}
          onRequest={() => openRequest()}
          signedIn={signedIn}
          showOfficeLink={showOfficeLink}
          sessionStatus={sessionStatus}
          retrySession={retrySession}
          catalogHref={catalogHref}
        />
      )}
      <main className={styles.main} id="main-content" tabIndex={-1}>
        {children}
      </main>
      {invitation ? null : <Footer catalogHref={catalogHref} />}
    </div>
  );
}
