import type { ReactNode } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { ActionField } from '@/shared/presentation/components/forms/ActionForm';
import { AsyncRegion } from '@/shared/presentation/components/AsyncRegion';
import type { Search } from '../../domain/office-search';
import { dayStart, parseOfficeDate } from '../../domain/office-date';
import { OfficeFilterForm, OfficeFilterSubmit } from './OfficeFilterForm';
import { calendarDate, Disclosure, officeHref } from './office-ui';

export const recentFirstSort = [
  { value: '', label: 'Сначала новые' },
  { value: 'oldest', label: 'Сначала старые' },
];

export type OfficeAppliedFilter = {
  name: string;
  label: string;
  value?: ReactNode;
  advanced?: boolean;
  related?: string[];
};

export function officeFilterPeriod(from?: string, to?: string) {
  const format = (raw: string) => {
    const date = parseOfficeDate(raw);
    return date ? calendarDate.format(dayStart(date)) : raw;
  };
  if (from && to && from === to) return format(from);
  return [from && 'с ' + format(from), to && 'по ' + format(to)]
    .filter(Boolean)
    .join(' ');
}

export function OfficeFilterOption({
  id,
  options,
}: {
  id: string;
  options: Promise<
    readonly { id: number; name?: string | null; email?: string }[] | null
  >;
}) {
  const fallback = `№${id}`;
  return (
    <AsyncRegion
      value={options}
      resetKey={id}
      fallback={fallback}
      errorFallback={fallback}
      label={null}
    >
      {(items) => {
        const option = items?.find((item) => item.id === Number(id));
        return option?.name ?? option?.email ?? fallback;
      }}
    </AsyncRegion>
  );
}

export function OfficeFilterBar({
  action,
  label,
  search,
  filters,
  reset,
  sort,
  advanced,
  openAdvanced,
  hidden,
  children,
}: {
  action: string;
  label: string;
  search: Search;
  filters: OfficeAppliedFilter[];
  reset?: Search;
  sort?: { value: string; label: string }[];
  advanced?: ReactNode;
  openAdvanced?: boolean;
  hidden?: ReactNode;
  children?: ReactNode;
}) {
  const applied = filters.filter(({ name, related }) =>
    Boolean(search[name] || related?.some((key) => search[key]))
  );
  const advancedCount = applied.filter(({ advanced }) => advanced).length;
  return (
    <OfficeFilterForm
      key={officeHref(action, search)}
      className="office-panel office-filter-bar"
      aria-label={label}
      action={action}
      preserveScroll
    >
      {hidden}
      {(children || sort) && (
        <div className="office-filters">
          {children}
          {sort && (
            <ActionField
              name="sort"
              label="Сортировка"
              initial={search.sort}
              options={sort}
            />
          )}
        </div>
      )}
      {advanced && (
        <Disclosure
          title={
            advancedCount
              ? `Дополнительные фильтры (${advancedCount})`
              : 'Дополнительные фильтры'
          }
          open={openAdvanced || advancedCount > 0}
        >
          <div className="office-filters">{advanced}</div>
        </Disclosure>
      )}
      <div className="action-row office-filter-actions">
        <OfficeFilterSubmit>Применить</OfficeFilterSubmit>
        {applied.length > 0 && (
          <Link
            className="office-text-link"
            href={officeHref(action, {
              ...(reset ?? {}),
              sort: sort ? search.sort : undefined,
            })}
            scroll={false}
          >
            Сбросить фильтры
          </Link>
        )}
      </div>
      {applied.length > 0 && (
        <ul className="office-applied-filters" aria-label="Применённые условия">
          {applied.map(({ name, label, value, related = [] }) => {
            const remaining: Search = { ...search, page: undefined };
            delete remaining[name];
            for (const key of related) delete remaining[key];
            return (
              <li key={name}>
                <Link href={officeHref(action, remaining)} scroll={false}>
                  <span className="sr-only">Снять условие </span>
                  <span>
                    <strong>{label}</strong>
                    {': '}
                    {value ?? search[name]}
                  </span>
                  <X size={16} aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </OfficeFilterForm>
  );
}
