'use client';

import { Brand } from '../components/Brand';
import { Footer } from '../widgets/Footer';
import { Header } from '../widgets/Header';
import type { HeaderProps } from '../model/layout';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode } from 'react';

export function Layout({
  children,
  onRequest,
  signedIn,
}: HeaderProps & { children: ReactNode }) {
  const pathname = usePathname() ?? '/';
  const invitation = pathname.startsWith('/reviews/invite/');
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
          key={`${pathname}:${signedIn}`}
          onRequest={onRequest}
          signedIn={signedIn}
        />
      )}
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
      {invitation ? null : <Footer />}
    </>
  );
}
