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
  Bell,
  CalendarDays,
  CircleUserRound,
  ClipboardList,
  FileText,
  History,
  House,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { LogoutForm } from '@/modules/auth/presentation/components/LogoutForm';

const operations = [
  { href: '/admin', label: 'Сегодня', Icon: House },
  { href: '/admin/requests', label: 'Заявки', Icon: ClipboardList },
  { href: '/admin/visits', label: 'Выезды', Icon: CalendarDays },
  { href: '/admin/clients', label: 'Клиенты', Icon: Users },
  { href: '/admin/equipment', label: 'Оборудование', Icon: Wrench },
  { href: '/admin/reviews', label: 'Отзывы', Icon: MessageSquare },
  { href: '/admin/notifications', label: 'Уведомления', Icon: Bell },
];
const management = [
  { href: '/admin/catalog', label: 'Каталог', Icon: Package },
  { href: '/admin/documents', label: 'Документы', Icon: FileText },
  { href: '/admin/access', label: 'Доступ', Icon: ShieldCheck },
  { href: '/admin/audit', label: 'Журнал', Icon: History },
];

// Sidebar dimensions in rem.
const collapsedWidth = 4.5;
const collapseThreshold = 10;
const minWidth = 12;
const maxWidth = 18;
const defaultWidth = 15;

function resizeSidebar(width: number) {
  return Math.min(maxWidth, Math.max(minWidth, width));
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
  const [collapsed, setCollapsed] = useState(false);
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

  function selectSection(href: string) {
    if (!menu || !menuToggle.current?.offsetWidth) return;
    if (href === pathname) main.current?.focus({ preventScroll: true });
    else focusDestination.current = href;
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
          onNavigate={() => selectSection(href)}
        >
          <Icon size={20} aria-hidden />
          <span className="office-nav-label">{label}</span>
        </Link>
      );
    });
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
        onKeyDown={(event) => {
          if (
            event.key === 'Escape' &&
            menu &&
            menuToggle.current?.offsetWidth
          ) {
            setMenuPage(null);
            menuToggle.current.focus();
          }
        }}
      >
        <div className="office-sidebar-scroll">
          <div className="office-brand">
            <Link
              href="/admin"
              aria-label="Септима — рабочая панель"
              title="Рабочая панель"
              onNavigate={() => selectSection('/admin')}
            >
              <span className="office-brand-mark" aria-hidden>
                <Wrench size={21} />
              </span>
              <span className="office-brand-label">
                <strong>Септима</strong>
                <small>Рабочая панель</small>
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
              aria-controls="office-navigation"
              aria-label={menu ? 'Закрыть меню' : 'Открыть меню'}
              onClick={() => setMenuPage(menu ? null : pathname)}
            >
              {menu ? (
                <X size={23} aria-hidden />
              ) : (
                <Menu size={23} aria-hidden />
              )}
            </button>
          </div>
          <div
            className="office-sidebar-content"
            data-open={menu}
            id="office-navigation"
          >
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
              <strong>{name}</strong>
              <span>{admin ? 'Администратор' : 'Менеджер'}</span>
              <Link
                href="/account"
                aria-label="Личный кабинет"
                title="Личный кабинет"
                onNavigate={() => selectSection('/account')}
              >
                <CircleUserRound size={20} aria-hidden />
                <span className="office-nav-label">Личный кабинет</span>
              </Link>
              <LogoutForm buttonClassName="office-logout" />
            </div>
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
    </div>
  );
}
