'use client';

import { phone } from '../data/contacts';
import { Brand } from '../components/Brand';
import type { HeaderProps } from '../model/layout';
import { Menu, Phone, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { NavigationLinks } from '../components/navigation/NavigationLinks';

export function Header({ onRequest }: HeaderProps) {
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
        <button type="button" className="button header-cta" onClick={onRequest}>
          Подобрать септик
        </button>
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
          <button
            type="button"
            className="button"
            onClick={() => {
              setExpanded(false);
              onRequest();
            }}
          >
            Подобрать септик
          </button>
        </nav>
      ) : null}
    </header>
  );
}
