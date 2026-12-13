'use client';

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CircleUserRound,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { LogoutForm } from '@/modules/auth/presentation/components/LogoutForm';
import { BrandMark, brandName } from '@/shared/presentation/components/Brand';
import { Modal } from '@/shared/presentation/components/Modal';

import { operations, management } from './data/sections';

// Sidebar dimensions in rem.
const collapsedWidth = 4.5;
const collapseThreshold = 10;
const minWidth = 12;
const maxWidth = 18;
const defaultWidth = 15;

function resizeSidebar(width: number) {
  return Math.min(maxWidth, Math.max(minWidth, width));
}

function OfficeNavigationContent({
  name,
  admin,
  pathname,
  onSelect,
}: {
  name: string;
  admin: boolean;
  pathname: string;
  onSelect?: (href: string) => void;
}) {
  function links(items: typeof operations) {
    return items.map(({ href, label, Icon }) => {
      const active =
        href === '/admin'
          ? pathname === href
          : pathname === href || pathname.startsWith(href + '/');
      return (
        <Link
          key={href}
          href={href}
          aria-current={active ? 'page' : undefined}
          aria-label={label}
          title={label}
          onNavigate={() => onSelect?.(href)}
        >
          <Icon size={20} aria-hidden />
          <span className="office-nav-label">{label}</span>
        </Link>
      );
    });
  }

  return (
    <>
      <nav className="office-nav" aria-label="Разделы панели">
        {links(operations)}
        {admin && (
          <div className="office-nav-group">
            <p>Управление</p>
            {links(management)}
          </div>
        )}
      </nav>
      <div className="office-profile">
        <Link
          href="/account"
          title={`Личный кабинет. ${name}`}
          onNavigate={() => onSelect?.('/account')}
        >
          <CircleUserRound size={20} aria-hidden />
          <span className="sr-only">Личный кабинет. </span>
          <span className="office-profile-label">
            <strong>{name}</strong>
            <span>{admin ? 'Администратор' : 'Менеджер'}</span>
          </span>
        </Link>
        <LogoutForm buttonClassName="icon-button office-logout" iconOnly />
      </div>
    </>
  );
}

export function OfficeNav({
  name,
  admin,
  children,
}: {
  name: string;
  admin: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [menuPage, setMenuPage] = useState<string | null>(null);
  const menu = menuPage === pathname;
  const [width, setWidth] = useState(defaultWidth);
  const [collapsed, updateCollapsed] = useState(false);
  const [compact, setCompact] = useState(false);
  const [hideHeader, setHideHeader] = useState(false);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const focusDestination = useRef<string | null>(null);
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    rem: number;
  } | null>(null);

  const sidebarCollapsed =
    dragWidth === null ? collapsed : dragWidth === collapsedWidth;
  const sidebarWidth = dragWidth ?? (collapsed ? collapsedWidth : width);
  const sidebarAction = sidebarCollapsed
    ? 'Развернуть боковую панель'
    : 'Свернуть боковую панель';

  function setCollapsed(value: boolean) {
    updateCollapsed(value);
    try {
      localStorage.setItem(
        compact ? 'office:compact' : 'office:wide',
        String(value)
      );
    } catch {
      // Storage can be disabled; keep the choice for this visit.
    }
  }

  useEffect(() => {
    const tablet = matchMedia('(48rem <= width <= 64rem)');
    function syncLayout() {
      setCompact(tablet.matches);
      let saved = null;
      try {
        saved = localStorage.getItem(
          tablet.matches ? 'office:compact' : 'office:wide'
        );
      } catch {
        // Use the layout default.
      }
      updateCollapsed(saved === null ? tablet.matches : saved === 'true');
    }
    const frame = requestAnimationFrame(syncLayout);
    tablet.addEventListener('change', syncLayout);
    return () => {
      cancelAnimationFrame(frame);
      tablet.removeEventListener('change', syncLayout);
    };
  }, []);

  useEffect(() => {
    let last = window.scrollY;
    const mobile = matchMedia('(width < 48rem)');
    function scroll() {
      const current = window.scrollY;
      if (mobile.matches && (Math.abs(current - last) > 4 || current < 60)) {
        setHideHeader(current > 60 && current > last);
        last = current;
      }
    }
    window.addEventListener('scroll', scroll, { passive: true });
    return () => window.removeEventListener('scroll', scroll);
  }, []);

  useEffect(() => {
    if (focusDestination.current === pathname) {
      focusDestination.current = null;
      main.current?.focus({ preventScroll: true });
    }
    if (menuPage && menuPage !== pathname) {
      if (menuToggle.current?.offsetWidth)
        main.current?.focus({ preventScroll: true });
      const frame = requestAnimationFrame(() => setMenuPage(null));
      return () => cancelAnimationFrame(frame);
    }
  }, [menuPage, pathname]);

  useEffect(() => {
    if (!menu) return;
    const desktop = window.matchMedia('(min-width: 48rem)');
    const closeOnDesktop = () => {
      if (desktop.matches) setMenuPage(null);
    };
    closeOnDesktop();
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [menu]);

  function selectSection(href: string) {
    focusDestination.current = href;
    setMenuPage(null);
  }

  function startResize(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || drag.current) return;

    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: sidebarWidth,
      rem: parseFloat(getComputedStyle(document.documentElement).fontSize),
    };
    setDragWidth(sidebarWidth);
  }

  function getDraggedWidth(event: PointerEvent<HTMLDivElement>) {
    const activeDrag = drag.current;
    if (activeDrag?.pointerId !== event.pointerId) return null;

    const candidate =
      activeDrag.startWidth +
      (event.clientX - activeDrag.startX) / activeDrag.rem;
    return candidate <= collapseThreshold
      ? collapsedWidth
      : resizeSidebar(candidate);
  }

  function stopResize() {
    drag.current = null;
    setDragWidth(null);
  }

  function finishResize(event: PointerEvent<HTMLDivElement>) {
    const nextWidth = getDraggedWidth(event);
    if (nextWidth === null) return;

    setCollapsed(nextWidth === collapsedWidth);
    if (nextWidth !== collapsedWidth) setWidth(nextWidth);
    stopResize();
  }

  function resizeWithKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (drag.current) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.releasePointerCapture(drag.current.pointerId);
        stopResize();
      }
      return;
    }

    switch (event.key) {
      case 'Enter':
        setCollapsed(!collapsed);
        break;
      case 'Home':
        setCollapsed(true);
        break;
      case 'End':
        setWidth(maxWidth);
        setCollapsed(false);
        break;
      case 'ArrowLeft':
        if (width <= minWidth) setCollapsed(true);
        else if (!collapsed) setWidth(resizeSidebar(width - 0.5));
        break;
      case 'ArrowRight':
        if (collapsed) setCollapsed(false);
        else setWidth(resizeSidebar(width + 0.5));
        break;
      default:
        return;
    }
    event.preventDefault();
  }
  return (
    <div
      className="office"
      style={
        { '--office-sidebar-width': `${sidebarWidth}rem` } as CSSProperties
      }
    >
      <a className="office-skip" href="#office-main">
        Перейти к содержимому
      </a>
      <aside
        id="office-sidebar"
        className="office-sidebar"
        data-collapsed={sidebarCollapsed}
        data-hidden={hideHeader}
        onKeyDown={(event) => {
          if (compact && !collapsed && event.key === 'Escape') {
            setCollapsed(true);
            event.currentTarget
              .querySelector<HTMLButtonElement>('.office-sidebar-toggle')
              ?.focus();
          }
        }}
      >
        <div className="office-sidebar-frame">
          <div className="office-brand">
            <Link
              href="/admin"
              aria-label={brandName + ' — рабочая панель'}
              title="Рабочая панель"
            >
              <span className="office-brand-mark" aria-hidden>
                <BrandMark size={20} />
              </span>
            </Link>
            <button
              className="office-sidebar-toggle"
              type="button"
              aria-label={sidebarAction}
              title={sidebarAction}
              aria-expanded={!sidebarCollapsed}
              aria-controls="office-navigation"
              onClick={() => setCollapsed(!collapsed)}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen size={20} aria-hidden />
              ) : (
                <PanelLeftClose size={20} aria-hidden />
              )}
            </button>
            <button
              ref={menuToggle}
              className="office-menu"
              type="button"
              aria-expanded={menu}
              aria-haspopup="dialog"
              aria-controls="office-mobile-menu"
              aria-label="Открыть меню"
              onClick={(event) => {
                event.currentTarget.focus({ preventScroll: true });
                setMenuPage(pathname);
              }}
            >
              <Menu size={23} aria-hidden />
            </button>
          </div>
          <div className="office-sidebar-content" id="office-navigation">
            <OfficeNavigationContent
              name={name}
              admin={admin}
              pathname={pathname}
            />
          </div>
        </div>
        <div
          className="office-sidebar-resize"
          data-dragging={dragWidth !== null}
          role="separator"
          tabIndex={0}
          aria-label="Ширина боковой панели"
          aria-controls="office-sidebar"
          aria-orientation="vertical"
          aria-valuemin={collapsedWidth}
          aria-valuemax={maxWidth}
          aria-valuenow={Math.round(sidebarWidth * 10) / 10}
          aria-valuetext={sidebarCollapsed ? 'Панель свёрнута' : undefined}
          onKeyDown={resizeWithKeyboard}
          onPointerDown={startResize}
          onPointerMove={(event) => {
            const nextWidth = getDraggedWidth(event);
            if (nextWidth !== null) setDragWidth(nextWidth);
          }}
          onPointerUp={finishResize}
          onLostPointerCapture={(event) => {
            if (drag.current?.pointerId === event.pointerId) stopResize();
          }}
        />
      </aside>
      <main ref={main} id="office-main" tabIndex={-1} className="office-main">
        <div className="office-content">{children}</div>
      </main>
      <Modal
        id="office-mobile-menu"
        open={menu}
        returnFocusRef={menuToggle}
        onClose={() => setMenuPage(null)}
        title="Меню рабочей панели"
        className="office-menu-dialog"
      >
        <p className="office-menu-title">Рабочая панель</p>
        <div className="office-sidebar-content">
          <OfficeNavigationContent
            name={name}
            admin={admin}
            pathname={pathname}
            onSelect={selectSection}
          />
        </div>
      </Modal>
    </div>
  );
}
