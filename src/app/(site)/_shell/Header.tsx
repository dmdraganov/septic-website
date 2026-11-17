'use client';

import { phone } from '@/shared/presentation/data/contacts';
import { accountSections } from '@/shared/presentation/data/account-sections';
import { Brand } from '@/shared/presentation/components/Brand';
import { LogoutForm } from '@/modules/auth/presentation/components/LogoutForm';
import {
  authPageHref,
  getAuthReturnTo,
} from '@/modules/auth/presentation/return-to';
import { Menu, Phone, UserRound, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { NavigationLinks } from '@/shared/presentation/components/navigation/NavigationLinks';

type HeaderProps = {
  onRequest: () => void;
  signedIn: boolean;
  sessionUnavailable: boolean;
};

export function Header({
  onRequest,
  signedIn,
  sessionUnavailable,
}: HeaderProps) {
  const [openMenu, setOpenMenu] = useState<'account' | 'navigation' | null>(
    null
  );
  const account = useRef<HTMLDivElement>(null);
  const accountLink = useRef<HTMLAnchorElement>(null);
  const navigationToggle = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const accountOpen = !sessionUnavailable && openMenu === 'account';
  const accountLinks = Object.values(accountSections);
  const navigationOpen = openMenu === 'navigation';
  const onAuthPage =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/forgot-password';
  const query = searchParams.toString();
  const returnTo = onAuthPage
    ? getAuthReturnTo(
        searchParams.getAll('returnTo').length === 1
          ? (searchParams.get('returnTo') ?? undefined)
          : undefined
      )
    : `${pathname}${query ? `?${query}` : ''}`;

  function navigateToAuth(
    page: '/login' | '/register',
    event: { preventDefault: () => void }
  ) {
    setOpenMenu(null);
    if (!onAuthPage && window.location.hash) {
      event.preventDefault();
      router.push(
        authPageHref(
          page,
          `${window.location.pathname}${window.location.search}${window.location.hash}`
        )
      );
    }
  }

  useEffect(() => {
    if (!openMenu) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isInOpenDialog(event.target)) {
        const toggle =
          openMenu === 'account'
            ? accountLink.current
            : navigationToggle.current;
        toggle?.focus();
        setOpenMenu(null);
      }
    };
    const dismissAccount = (event: PointerEvent) => {
      if (
        openMenu === 'account' &&
        !isInOpenDialog(event.target) &&
        !account.current?.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    document.addEventListener('keydown', escape);
    document.addEventListener('pointerdown', dismissAccount);
    return () => {
      document.removeEventListener('keydown', escape);
      document.removeEventListener('pointerdown', dismissAccount);
    };
  }, [openMenu]);

  return (
    <header className="site-header">
      <div className="header-inner header-main container">
        <Brand />
        <nav className="desktop-nav" aria-label="Основная навигация">
          <NavigationLinks active onNavigate={() => setOpenMenu(null)} />
        </nav>
        <div className="header-actions">
          <a
            className="icon-button header-call"
            href={phone.href}
            aria-label={`Позвонить: ${phone.label}`}
          >
            <Phone aria-hidden="true" />
          </a>
          <div
            className="header-account"
            ref={account}
            onPointerEnter={(event) => {
              if (
                !sessionUnavailable &&
                event.pointerType === 'mouse' &&
                (signedIn || window.matchMedia('(min-width: 1024px)').matches)
              ) {
                setOpenMenu('account');
              }
            }}
            onPointerLeave={(event) => {
              if (
                accountOpen &&
                event.pointerType === 'mouse' &&
                !document.querySelector('dialog[open]') &&
                !event.currentTarget.querySelector(':focus-visible')
              ) {
                setOpenMenu(null);
              }
            }}
            onBlur={(event) => {
              if (
                accountOpen &&
                event.relatedTarget &&
                !isInOpenDialog(event.relatedTarget) &&
                !event.currentTarget.contains(event.relatedTarget)
              ) {
                setOpenMenu(null);
              }
            }}
          >
            {sessionUnavailable ? (
              <button
                type="button"
                className="icon-button account-login"
                aria-label="Личный кабинет временно недоступен. Повторить загрузку"
                onClick={() => router.refresh()}
              >
                <UserRound
                  className="account-login-icon"
                  size={20}
                  aria-hidden="true"
                />
                <span className="account-login-label">Кабинет недоступен</span>
              </button>
            ) : signedIn ? (
              <Link
                ref={accountLink}
                className="icon-button account-avatar"
                href={accountSections.profile.href}
                aria-label="Личный кабинет"
                aria-current={
                  pathname === accountSections.profile.href ? 'page' : undefined
                }
                data-open={accountOpen}
                onFocus={(event) => {
                  if (event.currentTarget.matches(':focus-visible'))
                    setOpenMenu('account');
                }}
                onNavigate={() => setOpenMenu(null)}
              >
                <UserRound size={20} aria-hidden="true" />
              </Link>
            ) : (
              <Link
                ref={accountLink}
                className="icon-button account-login"
                aria-label="Войти"
                aria-current={pathname === '/login' ? 'page' : undefined}
                href={authPageHref('/login', returnTo)}
                onFocus={(event) => {
                  if (event.currentTarget.matches(':focus-visible'))
                    setOpenMenu('account');
                }}
                onNavigate={(event) => navigateToAuth('/login', event)}
              >
                <UserRound
                  className="account-login-icon"
                  size={20}
                  aria-hidden="true"
                />
                <span className="account-login-label">Войти</span>
              </Link>
            )}
            <nav
              id="account-navigation"
              className="account-navigation"
              aria-label="Аккаунт"
              hidden={!accountOpen}
            >
              {signedIn ? (
                accountLinks.map(({ href, label }) => (
                  <Link
                    key={href}
                    className="account-menu-item"
                    href={href}
                    aria-current={pathname === href ? 'page' : undefined}
                    onClick={(event) => {
                      if (event.defaultPrevented) return;
                      setOpenMenu(null);
                      accountLink.current?.focus();
                    }}
                  >
                    {label}
                  </Link>
                ))
              ) : (
                <Link
                  className="account-menu-item"
                  href={authPageHref('/register', returnTo)}
                  aria-current={pathname === '/register' ? 'page' : undefined}
                  onNavigate={(event) => navigateToAuth('/register', event)}
                >
                  Зарегистрироваться
                </Link>
              )}
              {signedIn ? (
                <LogoutForm buttonClassName="account-menu-item" />
              ) : null}
            </nav>
          </div>
          <button
            type="button"
            className="button header-cta"
            onClick={onRequest}
          >
            Подобрать септик
          </button>
          <button
            type="button"
            ref={navigationToggle}
            className="icon-button menu-toggle"
            aria-label={navigationOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={navigationOpen}
            aria-controls="mobile-navigation"
            onClick={() => setOpenMenu(navigationOpen ? null : 'navigation')}
          >
            {navigationOpen ? (
              <X aria-hidden="true" />
            ) : (
              <Menu aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
      {navigationOpen ? (
        <nav
          id="mobile-navigation"
          className="mobile-navigation container"
          aria-label="Мобильная навигация"
        >
          <NavigationLinks active onNavigate={() => setOpenMenu(null)} />
          <a href={phone.href}>{phone.label}</a>
          <span className="caption">С 9:00 до 19:00</span>
          <button
            type="button"
            className="button"
            onClick={() => {
              setOpenMenu(null);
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

function isInOpenDialog(target: EventTarget | null) {
  return target instanceof Element && target.closest('dialog[open]') !== null;
}
