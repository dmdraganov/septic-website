'use client';

import { useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  CalendarDays,
  ClipboardList,
  FileText,
  History,
  House,
  Menu,
  MessageSquare,
  Package,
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
  const [menu, setMenu] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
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
          onClick={() => setMenu(false)}
        >
          <Icon size={19} aria-hidden />
          {label}
        </Link>
      );
    });
  }
  return (
    <div className="office">
      <a className="office-skip" href="#office-main">
        Перейти к содержимому
      </a>
      <aside
        className="office-sidebar"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && menu) {
            setMenu(false);
            toggle.current?.focus();
          }
        }}
      >
        <div className="office-brand">
          <Link href="/admin" onClick={() => setMenu(false)}>
            <span className="office-brand-mark" aria-hidden>
              <Wrench size={21} />
            </span>
            <span>
              <strong>Септима</strong>
              <small>Рабочая панель</small>
            </span>
          </Link>
          <button
            ref={toggle}
            className="office-menu"
            type="button"
            aria-expanded={menu}
            aria-controls="office-navigation"
            aria-label={menu ? 'Закрыть меню' : 'Открыть меню'}
            onClick={() => setMenu(!menu)}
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
            <Link href="/account" onClick={() => setMenu(false)}>
              Личный кабинет
            </Link>
            <LogoutForm buttonClassName="office-logout" />
          </div>
        </div>
      </aside>
      <main id="office-main" tabIndex={-1} className="office-main">
        <div className="office-content">{children}</div>
      </main>
    </div>
  );
}
