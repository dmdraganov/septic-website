'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Phone, Waves, X } from 'lucide-react';
import { phone } from '../data/site';
import { EnquiryProvider } from './Enquiry';
import { EnquiryButton } from './EnquiryButton';
import { NavigationLinks } from './NavigationLinks';
import { MessengerLinks } from './Contacts';
import { ConsultantProvider } from './Consultant';

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="Септима — главная">
      <Waves aria-hidden="true" />
      <span translate="no">Септима</span>
    </Link>
  );
}
function Header() {
  const [expanded, setExpanded] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExpanded(false);
        menu.current?.focus();
      }
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [expanded]);
  return (
    <header className="site-header">
      <div className="header-inner container">
        <Brand />
        <nav className="desktop-nav" aria-label="Основная навигация">
          <NavigationLinks active onNavigate={() => setExpanded(false)} />
        </nav>
        <div className="header-contact">
          <a href={phone.href}>{phone.label}</a>
          <span>9:00–19:00</span>
        </div>
        <EnquiryButton className="button header-cta" arrow={false} />
        <a
          className="icon-button mobile-call"
          href={phone.href}
          aria-label={`Позвонить: ${phone.label}`}
        >
          <Phone aria-hidden="true" />
        </a>
        <button
          ref={menu}
          className="icon-button menu-toggle"
          aria-label={expanded ? 'Закрыть меню' : 'Открыть меню'}
          aria-expanded={expanded}
          aria-controls="mobile-navigation"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
      {expanded ? (
        <nav
          id="mobile-navigation"
          className="mobile-navigation container"
          aria-label="Мобильная навигация"
        >
          <NavigationLinks active onNavigate={() => setExpanded(false)} />
          <a href={phone.href}>{phone.label}</a>
          <span className="caption">С 9:00 до 19:00</span>
          <EnquiryButton arrow={false} onClick={() => setExpanded(false)} />
        </nav>
      ) : null}
    </header>
  );
}
function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-main">
          <div>
            <Brand />
            <p>
              Производство, монтаж
              <br />и обслуживание септиков
            </p>
          </div>
          <nav aria-label="Навигация в подвале">
            <NavigationLinks />
          </nav>
          <div className="footer-contact">
            <a href={phone.href}>{phone.label}</a>
            <p>С 9:00 до 19:00</p>
            <p>Москва и Московская область</p>
            <MessengerLinks compact />
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Септима</span>
          <div className="footer-documents">
            <Link href="/privacy">Политика обработки персональных данных</Link>
            <Link href="/consent">
              Согласие на обработку персональных данных
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
export function Layout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const invitation = pathname.startsWith('/reviews/invite/');
  return (
    <EnquiryProvider>
      <ConsultantProvider key={invitation ? 'invitation' : 'site'}>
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
          <Header key={pathname} />
        )}
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
        {invitation ? null : <Footer />}
      </ConsultantProvider>
    </EnquiryProvider>
  );
}
