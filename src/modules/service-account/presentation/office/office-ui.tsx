import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { officePage, type Search } from '../../infra/office-queries';

export const when = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Europe/Moscow',
});
export const clock = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Moscow',
});
export const fullDay = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'Europe/Moscow',
});
export const compactDay = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  timeZone: 'Europe/Moscow',
});
export const money = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});
const localTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Moscow',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});
export const datetimeField = (date?: Date | null) =>
  date ? localTime.format(date).replace(' ', 'T') : '';

export function officeHref(path: string, search: Search) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(search))
    if (typeof value === 'string' && value) query.set(key, value);
  return query.size ? path + '?' + query : path;
}

export function Heading({
  title,
  description,
  action,
  back,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="office-heading">
      {back && (
        <Link className="office-back" href={back.href}>
          <ArrowLeft size={18} aria-hidden />
          {back.label}
        </Link>
      )}
      <div className="office-heading-row">
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
    </header>
  );
}

export function Panel({
  title,
  action,
  children,
  className = '',
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={'office-panel ' + className}>
      <div className="office-panel-heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Disclosure({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <details id={id} className="office-disclosure">
      <summary>
        {title}
        <ChevronRight size={18} aria-hidden />
      </summary>
      <div>{children}</div>
    </details>
  );
}

export function Status({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'good' | 'attention' | 'danger';
}) {
  return (
    <span className="office-status" data-tone={tone}>
      {children}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="office-empty">{children}</p>;
}

export function DataTable({
  columns,
  rows,
}: {
  columns: string[];
  rows: { key: string | number; cells: ReactNode[] }[];
}) {
  return (
    <table className="office-table">
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ key, cells }) => (
          <tr key={key}>
            {cells.map((cell, index) => (
              <td key={columns[index]} data-label={columns[index]}>
                {index > 0 && (
                  <span className="office-table-label" aria-hidden>
                    {columns[index]}
                  </span>
                )}
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function notificationState(item: {
  deliveredAt: Date | null;
  sentAt: Date | null;
  cancelledAt: Date | null;
  failedAt: Date | null;
  channel: string;
  attempts: number;
}) {
  if (item.deliveredAt) return 'Доставлено';
  if (item.failedAt) return 'Ошибка отправки';
  if (item.cancelledAt) return 'Отменено';
  if (item.sentAt)
    return item.channel === 'email'
      ? 'Принято почтовым сервисом'
      : 'Доступно в кабинете';
  return item.attempts ? 'Ожидает повтора' : 'В очереди';
}

export const notificationKind = {
  visit_scheduled: 'Назначение выезда',
  visit_due: 'Напоминание о выезде',
  visit_changed: 'Перенос выезда',
  visit_cancelled: 'Отмена выезда',
  service_due: 'Следующее обслуживание',
};

export function notificationTime(item: {
  deliveredAt: Date | null;
  failedAt: Date | null;
  cancelledAt: Date | null;
  sentAt: Date | null;
  availableAt: Date;
}) {
  return (
    item.deliveredAt ??
    item.failedAt ??
    item.cancelledAt ??
    item.sentAt ??
    item.availableAt
  );
}

export function OfficePagination({
  path,
  search,
  total,
}: {
  path: string;
  search: Search;
  total: number;
}) {
  const { page, size } = officePage(search);
  if (page === 1 && total <= size) return null;
  return (
    <nav className="office-actions" aria-label="Страницы списка">
      {page > 1 && (
        <Link href={officeHref(path, { ...search, page: String(page - 1) })}>
          Предыдущая страница
        </Link>
      )}
      <span>
        Страница {page}
        {total > 0 ? ' из ' + Math.ceil(total / size) : ''}
      </span>
      {page * size < total && (
        <Link href={officeHref(path, { ...search, page: String(page + 1) })}>
          Следующая страница
        </Link>
      )}
    </nav>
  );
}
