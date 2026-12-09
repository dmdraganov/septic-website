import type { ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowDownUp,
  ArrowLeft,
  ArrowUp,
  ChevronRight,
} from 'lucide-react';
import { type OfficePage } from '../../infra/office/pagination';
import { type Search } from '@/modules/service-account/domain/office-search';
import { dayStart } from '../../domain/office-date';
import { moscowDate } from '../../domain/service-account';
import { visitLabels } from './labels';
import { Skeleton } from '@/shared/presentation/components/Skeleton';

export function officeVisitStatus(visit: {
  status: keyof typeof visitLabels;
  endsAt: Date | null;
  address: string | null;
  contact: string | null;
}) {
  return {
    label:
      visit.status === 'scheduled' &&
      (!visit.endsAt || !visit.address || !visit.contact)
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
  switcher = false,
}: {
  label: string;
  items: readonly { href: string; label: ReactNode; current?: boolean }[];
  switcher?: boolean;
}) {
  return (
    <nav
      className={
        switcher ? 'office-view-switcher' : 'office-tabs office-view-nav'
      }
      aria-label={label}
    >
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
  title: ReactNode;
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

type SortDirection = 'ascending' | 'descending';
type TableSortOption = {
  column: string;
  value: string;
  label: string;
  direction: SortDirection;
};
type TableSortColumns = Partial<
  Record<string, { direction?: SortDirection; href?: string; label?: string }>
>;

export function officeTableSort(
  path: string,
  search: Search,
  options: [TableSortOption, ...TableSortOption[]]
) {
  const active =
    options.find(({ value }) => value === search.sort) ?? options[0];
  const columns: TableSortColumns = {};

  for (const column of new Set(options.map((option) => option.column))) {
    const orders = options.filter((option) => option.column === column);
    const index = orders.indexOf(active);
    const next = orders[(index + 1) % orders.length];
    columns[column] = {
      direction: index >= 0 ? active.direction : undefined,
      href:
        next === active
          ? undefined
          : officeHref(path, { ...search, sort: next.value, page: undefined }),
      label: column + ', ' + next.label.toLocaleLowerCase('ru'),
    };
  }

  return { options, columns };
}

export function DataTable({
  columns,
  rows,
  columnWidths,
  numericColumns = [],
  sortColumns,
  loading = false,
}: {
  columns: string[];
  rows: { key: string | number; id?: string; cells: ReactNode[] }[];
  columnWidths?: readonly number[];
  numericColumns?: readonly number[];
  sortColumns?: TableSortColumns;
  loading?: boolean;
}) {
  return (
    <table
      className="office-table"
      role="table"
      aria-busy={loading || undefined}
      data-fixed-columns={columnWidths ? true : undefined}
    >
      {columnWidths && (
        <colgroup>
          {columns.map((column, index) => (
            <col key={column} style={{ width: columnWidths[index] + '%' }} />
          ))}
        </colgroup>
      )}
      <thead role="rowgroup">
        <tr role="row">
          {columns.map((column, index) => {
            const sort = sortColumns?.[column];
            const SortIcon =
              sort?.direction === 'ascending'
                ? ArrowUp
                : sort?.direction === 'descending'
                  ? ArrowDown
                  : ArrowDownUp;
            return (
              <th
                key={column}
                scope="col"
                role="columnheader"
                aria-sort={sort?.direction}
                data-numeric={numericColumns.includes(index) || undefined}
              >
                {sort?.href ? (
                  <>
                    <span className="office-table-sort-label">{column}</span>
                    <Link
                      className="office-table-sort"
                      href={sort.href}
                      aria-label={sort.label}
                      scroll={false}
                    >
                      <span>{column}</span>
                      <SortIcon size={15} aria-hidden />
                    </Link>
                  </>
                ) : sort?.direction ? (
                  <span className="office-table-sort">
                    <span>{column}</span>
                    <SortIcon size={15} aria-hidden />
                  </span>
                ) : (
                  column
                )}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody role="rowgroup" aria-hidden={loading || undefined}>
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

export function TableSkeleton({
  columns,
  leadingDetails = 0,
  ...layout
}: Pick<
  Parameters<typeof DataTable>[0],
  'columns' | 'columnWidths' | 'numericColumns' | 'sortColumns'
> & { leadingDetails?: number }) {
  return (
    <DataTable
      {...layout}
      columns={columns}
      loading
      rows={[0, 1, 2].map((key) => ({
        key,
        cells: columns.map((column, index) => (
          <div className="office-table-placeholder" key={column}>
            <Skeleton className={index === 0 ? 'h-4 w-4/5' : 'h-4 w-2/3'} />
            {index === 0 &&
              Array.from({ length: leadingDetails }, (_, line) => (
                <Skeleton key={line} className="h-3 w-1/2" />
              ))}
          </div>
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
