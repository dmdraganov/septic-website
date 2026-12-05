import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { type OfficePage } from '../../infra/office/pagination';
import { type Search } from '@/modules/service-account/domain/office-search';
import { dayStart } from '../../domain/office-date';
import { moscowDate } from '../../domain/service-account';
import { visitLabels } from './labels';
import { Skeleton } from '@/shared/presentation/components/Skeleton';

export function officeVisitStatus(visit: {
  status: keyof typeof visitLabels;
  crewId: number | null;
  endsAt: Date | null;
  address: string | null;
  contact: string | null;
}) {
  return {
    label:
      visit.status === 'scheduled' &&
      (!visit.crewId || !visit.endsAt || !visit.address || !visit.contact)
        ? 'Уточнить выезд'
        : visitLabels[visit.status],
    tone:
      visit.status === 'scheduled'
        ? 'attention'
        : visit.status === 'confirmed'
          ? 'good'
          : 'neutral',
  } as const;
}

export function OfficeVisitTime({
  day,
  start,
  end,
}: {
  day: string;
  start: Date;
  end: Date | null;
}) {
  const stamp = (date: Date) => (
    <time dateTime={date.toISOString()}>
      {(moscowDate(date) === day ? clock : when).format(date)}
    </time>
  );
  return (
    <>
      {stamp(start)}
      {end && <>–{stamp(end)}</>}
    </>
  );
}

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
export const calendarDate = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeZone: 'Europe/Moscow',
});
export function OfficeDate({ day }: { day: string }) {
  return <time dateTime={day}>{calendarDate.format(dayStart(day))}</time>;
}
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

export function OfficeViewNav({
  label,
  items,
}: {
  label: string;
  items: readonly { href: string; label: ReactNode; current?: boolean }[];
}) {
  return (
    <nav className="office-tabs" aria-label={label}>
      {items.map(({ href, label, current }) => (
        <Link
          key={href}
          href={href}
          aria-current={current ? 'page' : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function Heading({
  title,
  description,
  action,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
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
  id,
  title,
  heading: PanelHeading = 'h2',
  count,
  action,
  children,
  className = '',
}: {
  id?: string;
  title: string;
  heading?: 'h2' | 'h3';
  count?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={'office-panel ' + className}>
      <div className="office-panel-heading">
        <PanelHeading
          className={count === undefined ? undefined : 'office-count-heading'}
        >
          {title}
          {count !== undefined && (
            <span className="office-panel-count">
              <span className="sr-only">Всего: </span>
              {count}
            </span>
          )}
        </PanelHeading>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Disclosure({
  id,
  open,
  title,
  children,
}: {
  id?: string;
  open?: boolean;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <details id={id} className="office-disclosure" open={open}>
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
  numericColumns = [],
}: {
  columns: string[];
  rows: { key: string | number; id?: string; cells: ReactNode[] }[];
  numericColumns?: readonly number[];
}) {
  return (
    <table className="office-table" role="table">
      <thead role="rowgroup">
        <tr role="row">
          {columns.map((column, index) => (
            <th
              key={column}
              scope="col"
              role="columnheader"
              data-numeric={numericColumns.includes(index) || undefined}
            >
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map(({ key, id, cells }) => (
          <tr key={key} id={id} role="row">
            {cells.map((cell, index) => (
              <td
                key={columns[index]}
                role="cell"
                data-numeric={numericColumns.includes(index) || undefined}
              >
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

export function TableSkeleton({ columns }: { columns: string[] }) {
  return (
    <DataTable
      columns={columns}
      rows={[0, 1, 2].map((key) => ({
        key,
        cells: columns.map((column) => (
          <Skeleton key={column} className="my-2 h-4 w-3/4" />
        )),
      }))}
    />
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
  if (item.cancelledAt && item.sentAt && item.channel === 'email')
    return 'Отменено, письмо принято почтовым сервисом';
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
  pagination: { page, pageSize, total },
  pageParam = 'page',
  label = 'Страницы списка',
  anchor,
}: {
  path: string;
  search: Search;
  pagination: OfficePage;
  pageParam?: string;
  label?: string;
  anchor?: string;
}) {
  if (page === 1 && total <= pageSize) return null;
  const href = (number: number) =>
    officeHref(path, { ...search, [pageParam]: String(number) }) +
    (anchor ? '#' + anchor : '');
  return (
    <nav className="office-pagination" aria-label={label}>
      {page > 1 && <Link href={href(page - 1)}>Назад</Link>}
      <span>
        Страница {page} из {Math.ceil(total / pageSize)}
      </span>
      {page * pageSize < total && <Link href={href(page + 1)}>Далее</Link>}
    </nav>
  );
}
