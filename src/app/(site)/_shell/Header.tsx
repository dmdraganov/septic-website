'use client';

import { businessHours, phone } from '@/shared/presentation/data/contacts';
import {
  accountHome,
  accountSections,
  getAccountNavigationLinks,
} from '@/shared/presentation/data/account-sections';
import { Brand } from '@/shared/presentation/components/Brand';
import { LogoutForm } from '@/modules/auth/presentation/components/LogoutForm';
import {
  authPageHref,
  getAuthReturnTo,
} from '@/modules/auth/presentation/return-to';
import { Menu, Phone, UserRound, X } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { NavigationLinks } from '@/shared/presentation/components/navigation/NavigationLinks';
import headerStyles from './header.module.css';

const desktopHeaderQuery = '(min-width: 64em)';

type HeaderProps = {
  onRequest: () => void;
  signedIn: boolean;
  showOfficeLink: boolean;
  sessionStatus: 'loading' | 'unavailable' | 'ready';
  retrySession: () => void;
  catalogHref: string;
};

export function Header({
  onRequest,
  signedIn,
  showOfficeLink,
  sessionStatus,
  retrySession,
  catalogHref,
}: HeaderProps) {
  const [openMenu, setOpenMenu] = useState<'account' | 'navigation' | null>(
    null
  );
  const [pageActionVisible, setPageActionVisible] = useState(true);
  const header = useRef<HTMLElement>(null);
  const account = useRef<HTMLDivElement>(null);
  const accountLink = useRef<HTMLAnchorElement>(null);
  const navigationToggle = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const sessionReady = sessionStatus === 'ready';
  const accountOpen = sessionReady && openMenu === 'account';
  const accountLinks = getAccountNavigationLinks(pathname, showOfficeLink);
  const navigationOpen = openMenu === 'navigation';
  const hasPageRequestAction =
    pathname === '/' ||
    pathname === accountHome.href ||
    pathname === accountSections.requests.href;

  useEffect(() => {
    if (!hasPageRequestAction || !header.current) return;
    const main = document.getElementById('main-content');
    if (!main) return;

    const observer = new IntersectionObserver(
      ([entry]) => setPageActionVisible(entry.intersectionRatio > 0),
      { rootMargin: `-${header.current.offsetHeight}px 0px 0px` }
    );
    const action = document.getElementById('page-request-action');
    if (action) {
      observer.observe(action);
      return () => observer.disconnect();
    }

    // The account page can stream in after the site header has mounted.
    const pending = new MutationObserver(() => {
      const action = document.getElementById('page-request-action');
      if (!action) return;
      observer.observe(action);
      pending.disconnect();
    });
    pending.observe(main, { childList: true, subtree: true });

    return () => {
      pending.disconnect();
      observer.disconnect();
    };
  }, [hasPageRequestAction, pathname]);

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

  useEffect(() => {
    if (!navigationOpen) return;
    const desktop = window.matchMedia(desktopHeaderQuery);
    const close = () => setOpenMenu(null);
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, [navigationOpen]);

  return (
    <header
      className={headerStyles.siteHeader}
      ref={header}
      onBlur={(event) => {
        if (
          navigationOpen &&
          event.relatedTarget &&
          !event.currentTarget.contains(event.relatedTarget)
        ) {
          setOpenMenu(null);
        }
      }}
    >
      <div
        className={`${headerStyles.headerInner} ${headerStyles.headerMain} container`}
      >
        <Brand />
        <nav
          className={headerStyles.desktopNav}
          aria-label="Основная навигация"
        >
          <NavigationLinks
            catalogHref={catalogHref}
            active
            onNavigate={() => setOpenMenu(null)}
          />
        </nav>
        <div className={headerStyles.headerActions}>
          <a
            className="icon-button header-call"
            href={phone.href}
            aria-label={`Позвонить: ${phone.label}`}
          >
            <Phone aria-hidden="true" />
          </a>
          <div
            className={headerStyles.headerAccount}
            ref={account}
            onPointerEnter={(event) => {
              if (
                sessionReady &&
                event.pointerType === 'mouse' &&
                (signedIn || window.matchMedia(desktopHeaderQuery).matches)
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
            {sessionStatus === 'loading' ? (
              <Link
                className={`icon-button ${headerStyles.accountAvatar}`}
                href={accountHome.href}
                aria-label="Личный кабинет"
                prefetch={false}
              >
                <UserRound size={20} aria-hidden="true" />
              </Link>
            ) : sessionStatus === 'unavailable' ? (
              <button
                type="button"
                className={`icon-button ${headerStyles.accountLogin} ${headerStyles.accountRetry}`}
                aria-label="Личный кабинет временно недоступен. Повторить загрузку"
                onClick={retrySession}
              >
                <UserRound
                  className={headerStyles.accountLoginIcon}
                  size={20}
                  aria-hidden="true"
                />
                <span className={headerStyles.accountLoginLabel}>
                  Кабинет недоступен
                </span>
              </button>
            ) : signedIn ? (
              <Link
                ref={accountLink}
                className={`icon-button ${headerStyles.accountAvatar}`}
                href={accountHome.href}
                aria-label="Личный кабинет"
                aria-current={
                  pathname === accountHome.href ? 'page' : undefined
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
              <GuestAuthLink
                page="/login"
                ref={accountLink}
                className={`icon-button ${headerStyles.accountLogin}`}
                aria-label="Войти"
                aria-current={pathname === '/login' ? 'page' : undefined}
                onFocus={(event) => {
                  if (event.currentTarget.matches(':focus-visible'))
                    setOpenMenu('account');
                }}
                onNavigate={() => setOpenMenu(null)}
              >
                <UserRound
                  className={headerStyles.accountLoginIcon}
                  size={20}
                  aria-hidden="true"
                />
                <span className={headerStyles.accountLoginLabel}>Войти</span>
              </GuestAuthLink>
            )}
            <nav
              id="account-navigation"
              className={headerStyles.accountNavigation}
              aria-label="Аккаунт"
              hidden={!accountOpen}
            >
              {signedIn ? (
                accountLinks.map(({ href, label, current }) => (
                  <Link
                    key={href}
                    className={headerStyles.accountMenuItem}
                    href={href}
                    aria-current={current}
                    onClick={(event) => {
                      if (event.defaultPrevented) return;
                      setOpenMenu(null);
                      accountLink.current?.focus();
                    }}
                  >
                    {label}
                  </Link>
                ))
              ) : sessionReady ? (
                <GuestAuthLink
                  page="/register"
                  className={headerStyles.accountMenuItem}
                  aria-current={pathname === '/register' ? 'page' : undefined}
                  onNavigate={() => setOpenMenu(null)}
                >
                  Зарегистрироваться
                </GuestAuthLink>
              ) : null}
              {signedIn ? (
                <LogoutForm buttonClassName={headerStyles.accountMenuItem} />
              ) : null}
            </nav>
          </div>
          <button
            type="button"
            className={
              hasPageRequestAction && pageActionVisible
                ? `button ${headerStyles.headerCta} secondary`
                : `button ${headerStyles.headerCta}`
            }
            onClick={onRequest}
          >
            Подобрать септик
          </button>
          <button
            type="button"
            ref={navigationToggle}
            className={`icon-button ${headerStyles.menuToggle}`}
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
        <div
          className={headerStyles.mobileOverlay}
          onClick={(event) => {
            if (event.target !== event.currentTarget) return;
            navigationToggle.current?.focus({ preventScroll: true });
            setOpenMenu(null);
          }}
        >
          <nav
            id="mobile-navigation"
            className={headerStyles.mobileNavigation}
            aria-label="Мобильная навигация"
          >
            <div className={`${headerStyles.mobileLinks} container`}>
              <NavigationLinks
                catalogHref={catalogHref}
                active
                onNavigate={() => setOpenMenu(null)}
              />
            </div>
            <div className={headerStyles.mobileContact}>
              <div className={`${headerStyles.mobileActions} container`}>
                <a className={headerStyles.mobilePhone} href={phone.href}>
                  <Phone size={22} aria-hidden="true" />
                  <span>{phone.label}</span>
                  <span className="caption">Часы работы: {businessHours}</span>
                </a>
                <button
                  type="button"
                  className="button"
                  onClick={() => {
                    // The menu item unmounts before the dialog captures focus.
                    navigationToggle.current?.focus({ preventScroll: true });
                    setOpenMenu(null);
                    onRequest();
                  }}
                >
                  Подобрать септик
                </button>
              </div>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

// Guest links mount after the session check, outside the prerendered header.
function GuestAuthLink({
  page,
  onNavigate,
  ...props
}: Omit<ComponentProps<typeof Link>, 'href' | 'onNavigate'> & {
  page: '/login' | '/register';
  onNavigate: () => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const onAuthPage =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/forgot-password';
  const query = searchParams.toString();
  const returnPaths = searchParams.getAll('returnTo');
  const returnTo = onAuthPage
    ? getAuthReturnTo(returnPaths.length === 1 ? returnPaths[0] : undefined)
    : `${pathname}${query ? `?${query}` : ''}`;

  return (
    <Link
      {...props}
      href={authPageHref(page, returnTo)}
      onNavigate={(event) => {
        onNavigate();
        if (!onAuthPage && window.location.hash) {
          event.preventDefault();
          router.push(authPageHref(page, returnTo + window.location.hash));
        }
      }}
    />
  );
}

function isInOpenDialog(target: EventTarget | null) {
  return target instanceof Element && target.closest('dialog[open]') !== null;
}
