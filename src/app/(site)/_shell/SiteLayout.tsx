'use client';

import { Brand } from '@/shared/presentation/components/Brand';
import { Footer } from './Footer';
import { Header } from './Header';
import Link from 'next/link';
import { useOpenRequest } from '@/modules/requests/presentation/ui/hooks/useRequest';
import { type ReactNode } from 'react';

export function SiteLayout({
  children,
  signedIn,
  showOfficeLink,
  sessionStatus,
  retrySession,
  pathname,
  invitation,
}: {
  children: ReactNode;
  signedIn: boolean;
  showOfficeLink: boolean;
  sessionStatus: 'loading' | 'unavailable' | 'ready';
  retrySession: () => void;
  pathname: string;
  invitation: boolean;
}) {
  const openRequest = useOpenRequest();
  return (
    <>
      <a className="skip-link" href="#main-content">
        Перейти к содержимому
      </a>
      {invitation ? (
        <header className="site-header">
          <div className="header-inner container">
            <Brand />
            <Link
              className="invitation-contact"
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
        />
      )}
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
      {invitation ? null : <Footer />}
    </>
  );
}
