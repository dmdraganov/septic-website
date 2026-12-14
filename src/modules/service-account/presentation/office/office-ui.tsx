import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowDownUp, ArrowLeft, ArrowUp } from 'lucide-react';
import { officeHref, type Search } from '@/shared/domain/office-search';
import { dayStart } from '../../domain/office-date';
import { Skeleton } from '@/shared/presentation/components/Skeleton';
import { NavigationTabs } from '@/shared/presentation/components/navigation/NavigationTabs';
import { OfficeTableSortIcon } from './OfficeTableSortIcon';
import { OfficeSummary } from './OfficeSummary';
import { OfficeActionRegion } from './OfficeActionRegion';

export { officeHref };

export const when = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'short',
  timeStyle: 'short',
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

export function OfficeViewNav({
  label,
  items,
}: {
  label: string;
  items: readonly { href: string; label: ReactNode; current?: boolean }[];
}) {
  return (
    <NavigationTabs
      className="office-view-nav"
      label={label}
      items={items.map(({ current, ...item }) => ({
        ...item,
        current: current ? 'page' : undefined,
      }))}
    />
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
      <OfficeActionRegion>{children}</OfficeActionRegion>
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
      <OfficeSummary>{title}</OfficeSummary>
      <div>{children}</div>
    </details>
  );
}

export function Status({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'good' | 'attention' | 'danger' | 'info';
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
  criterion?: string;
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
      label: [column, next.criterion, next.label.toLocaleLowerCase('ru')]
        .filter(Boolean)
        .join(', '),
    };
  }

  return { options, columns };
}

export function DataTable({
  columns,
  rows,
  columnWidths,
  secondaryColumns = [],
  numericColumns = [],
  sortColumns,
  loading = false,
}: {
  columns: string[];
  rows: { key: string | number; id?: string; cells: ReactNode[] }[];
  columnWidths?: readonly number[];
  secondaryColumns?: readonly string[];
  numericColumns?: readonly number[];
  sortColumns?: TableSortColumns;
  loading?: boolean;
}) {
  const secondary = columns.map((column) => secondaryColumns.includes(column));
  const hasSecondary = secondary.some(Boolean);
  return (
    <table
      className="office-table"
      role="table"
      aria-busy={loading || undefined}
      data-secondary-columns={hasSecondary || undefined}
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
                      title={sort.label}
                      prefetch={false}
                      scroll={false}
                    >
                      <span>{column}</span>
                      <OfficeTableSortIcon>
                        <SortIcon size={15} aria-hidden />
                      </OfficeTableSortIcon>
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
                data-secondary={secondary[index] || undefined}
              >
                {index > 0 && (
                  <span className="office-table-label" aria-hidden>
                    {columns[index]}
                  </span>
                )}
                <div className="office-table-value">{cell}</div>
              </td>
            ))}
            {hasSecondary && !loading && (
              <td
                className="office-table-details"
                colSpan={columns.length}
                role="cell"
              >
                <details>
                  <OfficeSummary>Подробнее</OfficeSummary>
                  <dl>
                    {columns.map((column, index) =>
                      secondary[index] ? (
                        <div key={column}>
                          <dt>{column}</dt>
                          <dd>{cells[index]}</dd>
                        </div>
                      ) : null
                    )}
                  </dl>
                </details>
              </td>
            )}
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
  | 'columns'
  | 'columnWidths'
  | 'secondaryColumns'
  | 'numericColumns'
  | 'sortColumns'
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
